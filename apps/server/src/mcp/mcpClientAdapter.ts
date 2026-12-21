import {
  Client,
  StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";
import { authenticatedInProcessMcpFetch } from "./mcpServer.js";

export interface McpToolExecutionTrace {
  toolName: string;
  inputSummary: Record<string, unknown>;
  status: "success" | "error";
  durationMs: number;
  resultSummary: string;
}

export interface McpToolClientOptions {
  bearerToken: string;
  mcpUrl?: string;
}

export class TwiggyMcpClientAdapter {
  private readonly bearerToken: string;
  private readonly mcpUrl: string;
  private client: Client | null = null;
  private transport: StreamableHTTPClientTransport | null = null;

  constructor(options: McpToolClientOptions) {
    this.bearerToken = options.bearerToken;
    this.mcpUrl = options.mcpUrl || "http://internal.twiggy.local/mcp";
  }

  async connect(): Promise<void> {
    if (this.client) return;
    const isInternal = this.mcpUrl.startsWith("http://internal.twiggy.local");

    this.transport = new StreamableHTTPClientTransport(new URL(this.mcpUrl), {
      requestInit: {
        headers: {
          Authorization: `Bearer ${this.bearerToken}`,
        },
      },
      ...(isInternal
        ? {
            fetch: (url: string | URL, init?: RequestInit) =>
              authenticatedInProcessMcpFetch(url, init),
          }
        : {}),
    });

    this.client = new Client({
      name: "twiggy-genie-agent",
      version: "1.0.0",
    });

    await this.client.connect(this.transport);
  }

  async listTools() {
    await this.connect();
    return this.client!.listTools();
  }

  async callTool<T = Record<string, unknown>>(
    name: string,
    args: Record<string, unknown>,
  ): Promise<{
    data: T;
    isError: boolean;
    durationMs: number;
  }> {
    await this.connect();
    const start = Date.now();
    const res = await this.client!.callTool({
      name,
      arguments: args,
    });
    const durationMs = Date.now() - start;

    let parsed: Record<string, unknown> = {};
    if (res.structuredContent && typeof res.structuredContent === "object") {
      parsed = res.structuredContent as Record<string, unknown>;
    } else if (Array.isArray(res.content)) {
      const textPart = res.content.find(
        (c): c is { type: "text"; text: string } =>
          c.type === "text" && typeof c.text === "string",
      );
      if (textPart) {
        try {
          parsed = JSON.parse(textPart.text) as Record<string, unknown>;
        } catch {
          parsed = { rawText: textPart.text };
        }
      }
    }

    return {
      data: parsed as T,
      isError: Boolean(res.isError),
      durationMs,
    };
  }

  async close(): Promise<void> {
    if (this.client) {
      await this.client.close();
      this.client = null;
      this.transport = null;
    }
  }
}
