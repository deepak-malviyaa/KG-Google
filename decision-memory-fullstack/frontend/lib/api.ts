export async function getContext() {
  const response = await fetch("/api/context", {
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(
      `Context request failed with status ${response.status}`
    );
  }

  return response.json();
}

export async function ask(question: string) {
  const response = await fetch("/api/ask", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      decision_id: "D001",
      question,
    }),
  });

  if (!response.ok) {
    throw new Error(
      `Agent request failed with status ${response.status}`
    );
  }

  return response.json();
}