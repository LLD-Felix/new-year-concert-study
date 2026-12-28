import worker from "../../worker/src/index";

interface PagesContext {
  request: Request;
  env: Record<string, string>;
}

export async function onRequest(
  context: PagesContext
): Promise<Response> {
  return worker.fetch(context.request, context.env as never);
}
