import json
from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from pydantic_settings import BaseSettings, SettingsConfigDict
from google.cloud import spanner
from google import genai
from google.genai import types

class Settings(BaseSettings):
    google_cloud_project:str=""; spanner_instance_id:str=""; spanner_database_id:str=""
    vertex_location:str="global"; gemini_model:str="gemini-2.5-flash"
    frontend_origin:str="http://localhost:3000"; use_mock_data:bool=True
    model_config=SettingsConfigDict(env_file=str(Path(__file__).resolve().parents[1] / ".env"),extra="ignore")
s=Settings()

def _missing_spanner_settings():
    missing=[]
    if not s.google_cloud_project:missing.append("GOOGLE_CLOUD_PROJECT")
    if not s.spanner_instance_id:missing.append("SPANNER_INSTANCE_ID")
    if not s.spanner_database_id:missing.append("SPANNER_DATABASE_ID")
    return missing

MOCK={"decision":{"decision_id":"D001","decision_title":"Select BigQuery as the analytical platform for Project Atlas","rationale":"Existing GCP investment; Dataflow integration; lower operational overhead; favorable POC performance.","decision_status":"Approved","project_name":"Project Atlas","business_domain":"Retail Analytics","technology_name":"BigQuery","proposed_by":"Aarav Mehta","approved_by":"Maya Rao","approval_role":"Architecture Review Board Lead"},"evidence":[{"document_id":"DOC001","title":"Project Atlas Architecture Decision Record","document_type":"ADR","source_uri":"gs://decision-memory-demo/atlas-adr.txt"},{"document_id":"DOC002","title":"Data Platform Cost Comparison","document_type":"Cost Analysis","source_uri":"gs://decision-memory-demo/cost.txt"},{"document_id":"DOC003","title":"Architecture Review Minutes","document_type":"Meeting Minutes","source_uri":"gs://decision-memory-demo/minutes.txt"}],"alternatives":[{"alternative_id":"ALT001","alternative_name":"Snowflake","evaluation_score":7.4,"rejection_reason":"Additional integration effort and separate operating model."}],"direct_impact":[{"application_id":"APP001","application_name":"Customer Analytics Dashboard","criticality":"High","owner_team":"Analytics Team"},{"application_id":"APP002","application_name":"Regulatory Reporting Service","criticality":"Critical","owner_team":"Compliance Technology"},{"application_id":"APP003","application_name":"Data Ingestion Pipeline","criticality":"Critical","owner_team":"Data Platform"}],"downstream_impact":[{"downstream_application":"Finance Reporting Portal","criticality":"High","owner_team":"Finance Technology"}],"risks":[{"risk_id":"R001","risk_title":"High operational overhead from an additional data platform","severity":"High"},{"risk_id":"R002","risk_title":"Vendor concentration in a single cloud provider","severity":"Medium"}]}

QUERIES={
"core":"GRAPH DecisionContextGraph MATCH (d:Decisions)-[:RELATED_TO]->(p:Projects), (d)-[:SELECTED]->(t:Technologies), (d)-[:PROPOSED_BY]->(proposer:People), (d)-[approval:APPROVED_BY]->(approver:People) WHERE d.decision_id=@id RETURN d.decision_id,d.decision_title,d.rationale,d.decision_status,p.project_name,p.business_domain,t.technology_name,proposer.person_name AS proposed_by,approver.person_name AS approved_by,approval.approval_role",
"evidence":"GRAPH DecisionContextGraph MATCH (d:Decisions)-[e:SUPPORTED_BY]->(x:Documents) WHERE d.decision_id=@id RETURN x.document_id,x.title,x.document_type,x.source_uri,e.evidence_type",
"alternatives":"GRAPH DecisionContextGraph MATCH (d:Decisions)-[r:REJECTED]->(x:Alternatives) WHERE d.decision_id=@id RETURN x.alternative_id,x.alternative_name,x.evaluation_score,r.rejection_reason",
"direct_impact":"GRAPH DecisionContextGraph MATCH (d:Decisions)-[i:AFFECTS]->(x:Applications) WHERE d.decision_id=@id RETURN x.application_id,x.application_name,x.criticality,x.owner_team,i.impact_type",
"downstream_impact":"GRAPH DecisionContextGraph MATCH (d:Decisions)-[:AFFECTS]->(a:Applications)<-[:DEPENDS_ON]-(x:Applications) WHERE d.decision_id=@id RETURN a.application_name AS direct_application,x.application_name AS downstream_application,x.criticality,x.owner_team",
"risks":"GRAPH DecisionContextGraph MATCH (d:Decisions)-[a:ADDRESSES]->(x:Risks) WHERE d.decision_id=@id RETURN x.risk_id,x.risk_title,x.severity,x.risk_status,a.response_type"}

def _fallback_names_from_query(sql:str):
    upper_sql=sql.upper()
    idx=upper_sql.find(" RETURN ")
    if idx==-1:return []
    out=[]
    for expr in sql[idx+8:].split(","):
        part=expr.strip()
        if not part:continue
        upper_part=part.upper()
        as_idx=upper_part.rfind(" AS ")
        if as_idx!=-1:
            out.append(part[as_idx+4:].strip())
            continue
        token=part.split(".")[-1].strip()
        out.append(token)
    return out

def run(sql,id):
    missing=_missing_spanner_settings()
    if missing:
        raise HTTPException(503,f"Missing Spanner configuration: {', '.join(missing)}. Set USE_MOCK_DATA=true for local demo mode.")
    client=spanner.Client(project=s.google_cloud_project);db=client.instance(s.spanner_instance_id).database(s.spanner_database_id)
    with db.snapshot() as snap:
        result=snap.execute_sql(sql,params={"id":id},param_types={"id":spanner.param_types.STRING})
        rows=list(result)
        if not rows:return []
        names=[]
        if result.metadata and result.metadata.row_type and result.metadata.row_type.fields:
            names=[f.name for f in result.metadata.row_type.fields]
        if not names:names=_fallback_names_from_query(sql)
        return [dict(zip(names,row)) for row in rows] if names else [list(row) for row in rows]
def context(id):
    if s.use_mock_data:return MOCK if id=="D001" else None
    core=run(QUERIES["core"],id)
    if not core:return None
    return {"decision":core[0],**{k:run(v,id) for k,v in QUERIES.items() if k!="core"}}
class Ask(BaseModel):
    decision_id:str=Field(min_length=1);question:str=Field(min_length=3,max_length=1000)
app=FastAPI(title="Enterprise Decision Memory API")
app.add_middleware(CORSMiddleware,allow_origins=[s.frontend_origin],allow_credentials=True,allow_methods=["*"],allow_headers=["*"])
@app.get("/health")
def health():return {"status":"ok","mock":s.use_mock_data}
@app.get("/api/decisions/{id}/context")
def get_context(id:str):
    c=context(id)
    if not c:raise HTTPException(404,"Decision not found")
    return c
@app.post("/api/ask")
def ask(req:Ask):
    c=context(req.decision_id)
    if not c:raise HTTPException(404,"Decision not found")
    if s.use_mock_data:
        d=c["decision"];answer=f'{d["technology_name"]} was selected for {d["project_name"]} because {d["rationale"]} It affects {len(c["direct_impact"])} direct applications and {len(c["downstream_impact"])} downstream application.'
    else:
        ai=genai.Client(vertexai=True,project=s.google_cloud_project,location=s.vertex_location)
        prompt="Answer only from the supplied enterprise context. Include rationale, evidence, alternatives, impact and sources. CONTEXT: "+json.dumps(c,default=str)+" QUESTION: "+req.question
        answer=ai.models.generate_content(model=s.gemini_model,contents=prompt,config=types.GenerateContentConfig(temperature=.1)).text
    return {"decision_id":req.decision_id,"answer":answer,"context":c,"sources":[{"id":x["document_id"],"title":x["title"],"uri":x.get("source_uri")} for x in c["evidence"]]}
