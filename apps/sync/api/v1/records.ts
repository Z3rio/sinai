import { hosted } from "../../src/vercel.js";

export function GET(request: Request): Promise<Response> {
  return hosted().handle(request);
}

export function POST(request: Request): Promise<Response> {
  return hosted().handle(request);
}

export function DELETE(request: Request): Promise<Response> {
  return hosted().handle(request);
}

export function OPTIONS(request: Request): Promise<Response> {
  return hosted().handle(request);
}
