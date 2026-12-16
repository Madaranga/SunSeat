export async function api(path, body, signal) {
  const r = await fetch((import.meta.env.VITE_API_URL || "/api") + "/" + path, {
    signal: signal ?? AbortSignal.timeout(55000),
    ...(body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
  });
  const d = await r.json().catch(() => null);
  if (!r.ok || !d)
    throw Error(
      d?.detail?.[0]?.msg ||
        d?.detail ||
        "SunSeat could not connect. Please try again.",
    );
  return d;
}
