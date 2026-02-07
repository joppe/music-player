/**
 * MPD Connection Manager
 *
 * Handles low-level TCP connection and MPD protocol communication
 */

export interface MPDConnectionConfig {
  host?: string;
  port?: number;
  password?: string;
  /**
   * Optional connection factory function for testing.
   * If provided, this will be used instead of Deno.connect
   */
  connectionFactory?: (options: Deno.ConnectOptions) => Promise<Deno.Conn>;
}

export interface MPDResponse {
  ok: boolean;
  data: string;
  error?: string;
}

export class MPDConnection {
  private host: string;
  private port: number;
  private password?: string;
  private connectionFactory: (
    options: Deno.ConnectOptions,
  ) => Promise<Deno.Conn>;
  private conn?: Deno.Conn;
  private connected: boolean = false;
  private buffer: string = "";
  private decoder: TextDecoder;
  private encoder: TextEncoder;

  constructor(config: MPDConnectionConfig = {}) {
    this.host = config.host || "localhost";
    this.port = config.port || 6600;
    this.password = config.password;
    this.connectionFactory = config.connectionFactory || Deno.connect;
    this.decoder = new TextDecoder();
    this.encoder = new TextEncoder();
  }

  /**
   * Connect to the MPD server
   */
  async connect(): Promise<void> {
    if (this.connected) {
      throw new Error("Already connected to MPD server");
    }

    try {
      this.conn = await this.connectionFactory({
        hostname: this.host,
        port: this.port,
      });

      // Read the MPD greeting (e.g., "OK MPD 0.23.0")
      const greeting = await this.readUntil("\n");

      if (!greeting.startsWith("OK MPD")) {
        throw new Error(`Invalid MPD greeting: ${greeting}`);
      }

      this.connected = true;

      // Authenticate if password is provided
      if (this.password) {
        await this.sendCommand(`password ${this.password}`);
      }
    } catch (error) {
      this.connected = false;
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`Failed to connect to MPD server: ${message}`);
    }
  }

  /**
   * Disconnect from the MPD server
   */
  async disconnect(): Promise<void> {
    if (!this.connected || !this.conn) {
      return;
    }

    try {
      await this.sendCommand("close");
    } catch {
      // Ignore errors on disconnect
    } finally {
      this.conn.close();
      this.connected = false;
      this.conn = undefined;
      this.buffer = "";
    }
  }

  /**
   * Check if connected to MPD server
   */
  isConnected(): boolean {
    return this.connected;
  }

  /**
   * Send a command to the MPD server
   */
  async sendCommand(command: string): Promise<MPDResponse> {
    if (!this.connected || !this.conn) {
      throw new Error("Not connected to MPD server");
    }

    // Send command
    const commandData = this.encoder.encode(command + "\n");
    await this.conn.write(commandData);

    // Read response
    const response = await this.readResponse();
    return response;
  }

  /**
   * Send multiple commands as a command list
   */
  async sendCommandList(commands: string[]): Promise<MPDResponse> {
    const commandList = [
      "command_list_begin",
      ...commands,
      "command_list_end",
    ].join("\n");

    return await this.sendCommand(commandList);
  }

  /**
   * Read response from MPD server until OK or ACK
   */
  private async readResponse(): Promise<MPDResponse> {
    let data = "";

    while (true) {
      const line = await this.readUntil("\n");

      if (line.startsWith("OK")) {
        return {
          ok: true,
          data: data.trim(),
        };
      } else if (line.startsWith("ACK")) {
        // Parse error: ACK [error@command_listNum] {current_command} message_text
        const errorMatch = line.match(/ACK \[(\d+)@(\d+)\] \{([^}]*)\} (.+)/);
        const errorMessage = errorMatch ? errorMatch[4] : line;

        return {
          ok: false,
          data: data.trim(),
          error: errorMessage,
        };
      } else {
        data += line + "\n";
      }
    }
  }

  /**
   * Read from connection until delimiter is found
   */
  private async readUntil(delimiter: string): Promise<string> {
    const buffer = new Uint8Array(1024);

    while (true) {
      const delimiterIndex = this.buffer.indexOf(delimiter);

      if (delimiterIndex !== -1) {
        const line = this.buffer.substring(0, delimiterIndex);
        this.buffer = this.buffer.substring(delimiterIndex + delimiter.length);
        return line;
      }

      if (!this.conn) {
        throw new Error("Connection closed");
      }

      const bytesRead = await this.conn.read(buffer);

      if (bytesRead === null) {
        throw new Error("Connection closed by server");
      }

      this.buffer += this.decoder.decode(buffer.subarray(0, bytesRead));
    }
  }

  /**
   * Parse MPD response into key-value pairs
   */
  parseResponse(response: string): Record<string, string | string[]> {
    const result: Record<string, string | string[]> = {};
    const lines = response.split("\n").filter((line) => line.trim());

    for (const line of lines) {
      const colonIndex = line.indexOf(":");
      if (colonIndex === -1) continue;

      const key = line.substring(0, colonIndex).trim();
      const value = line.substring(colonIndex + 1).trim();

      // Handle multiple values for the same key
      if (key in result) {
        if (Array.isArray(result[key])) {
          (result[key] as string[]).push(value);
        } else {
          result[key] = [result[key] as string, value];
        }
      } else {
        result[key] = value;
      }
    }

    return result;
  }
}
