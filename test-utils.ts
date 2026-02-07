/**
 * Mock TCP connection for testing MPD classes
 */

export class MockConn implements Deno.Conn {
  localAddr: Deno.Addr = {
    transport: "tcp",
    hostname: "localhost",
    port: 6600,
  };
  remoteAddr: Deno.Addr = {
    transport: "tcp",
    hostname: "localhost",
    port: 6600,
  };
  rid = 1;
  readable: ReadableStream<Uint8Array<ArrayBuffer>>;
  writable: WritableStream<Uint8Array<ArrayBuffer>>;

  private readQueue: Uint8Array<ArrayBuffer>[] = [];
  private writeBuffer: Uint8Array<ArrayBuffer>[] = [];
  private encoder = new TextEncoder();
  private decoder = new TextDecoder();
  private closed = false;

  constructor() {
    const self = this;

    // Create empty streams - we use read()/write() methods instead
    this.readable = new ReadableStream({
      pull(_controller) {
        // Not used - MockConn uses read() method directly
        return Promise.resolve();
      },
    }) as ReadableStream<Uint8Array<ArrayBuffer>>;

    this.writable = new WritableStream({
      write(chunk) {
        self.writeBuffer.push(chunk as Uint8Array<ArrayBuffer>);
      },
    }) as WritableStream<Uint8Array<ArrayBuffer>>;
  }

  /**
   * Queue data to be read
   */
  queueRead(data: string): void {
    this.readQueue.push(this.encoder.encode(data) as Uint8Array<ArrayBuffer>);
  }

  /**
   * Get all written data as string
   */
  getWrittenData(): string {
    return this.writeBuffer.map((buf) => this.decoder.decode(buf)).join("");
  }

  /**
   * Get the last written command
   */
  getLastCommand(): string {
    if (this.writeBuffer.length === 0) return "";
    const lastBuf = this.writeBuffer[this.writeBuffer.length - 1];
    return this.decoder.decode(lastBuf).trim();
  }

  /**
   * Clear write buffer
   */
  clearWriteBuffer(): void {
    this.writeBuffer = [];
  }

  async read(p: Uint8Array): Promise<number | null> {
    if (this.closed) return null;

    // Wait up to 500ms for data
    let attempts = 0;
    while (this.readQueue.length === 0 && attempts < 500) {
      await new Promise((resolve) => setTimeout(resolve, 1));
      attempts++;
    }

    if (this.closed) return null;
    if (this.readQueue.length === 0) {
      throw new Error(
        "MockConn: No data available to read - test may need to queue more data",
      );
    }

    const chunk = this.readQueue.shift()!;
    const len = Math.min(p.length, chunk.length);
    p.set(chunk.subarray(0, len));

    if (len < chunk.length) {
      this.readQueue.unshift(chunk.subarray(len) as Uint8Array<ArrayBuffer>);
    }

    return len;
  }

  async write(p: Uint8Array): Promise<number> {
    if (this.closed) throw new Error("Connection closed");
    this.writeBuffer.push(new Uint8Array(p) as Uint8Array<ArrayBuffer>);
    return p.length;
  }

  close(): void {
    this.closed = true;
  }

  closeWrite(): Promise<void> {
    return Promise.resolve();
  }

  ref(): void {}
  unref(): void {}

  [Symbol.dispose](): void {
    this.close();
  }

  setNoDelay(_noDelay?: boolean): void {}
  setKeepAlive(_keepAlive?: boolean): void {}
}

/**
 * Create a connection factory for testing that returns a MockConn
 * with the MPD greeting already queued
 */
export function createMockConnectionFactory(mockConn: MockConn) {
  return (_options: Deno.ConnectOptions): Promise<Deno.Conn> => {
    // Queue the MPD greeting
    mockConn.queueRead("OK MPD 0.23.0\n");
    return Promise.resolve(mockConn as Deno.Conn);
  };
}
