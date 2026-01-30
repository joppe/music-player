/**
 * Unit tests for MPDConnection class
 */

import { assertEquals, assertRejects } from "@std/assert";
import { MPDConnection } from "./mpd-connection.ts";
import { MockConn, createMockConnectionFactory } from "./test-utils.ts";

Deno.test("MPDConnection - constructor sets default config", () => {
  const connection = new MPDConnection();
  assertEquals(connection.isConnected(), false);
});

Deno.test("MPDConnection - constructor accepts custom config", () => {
  const connection = new MPDConnection({
    host: "192.168.1.100",
    port: 6601,
    password: "secret",
  });
  assertEquals(connection.isConnected(), false);
});

Deno.test("MPDConnection - connect establishes connection", async () => {
  const mockConn = new MockConn();
  const connection = new MPDConnection({
    connectionFactory: createMockConnectionFactory(mockConn),
  });

  await connection.connect();
  assertEquals(connection.isConnected(), true);
});

Deno.test("MPDConnection - connect with password authenticates", async () => {
  const mockConn = new MockConn();
  const connection = new MPDConnection({
    password: "mypassword",
    connectionFactory: createMockConnectionFactory(mockConn),
  });

  // Queue the response for the password command
  setTimeout(() => mockConn.queueRead("OK\n"), 10);

  await connection.connect();

  const written = mockConn.getWrittenData();
  assertEquals(written.includes("password mypassword"), true);
  assertEquals(connection.isConnected(), true);
});

Deno.test("MPDConnection - connect fails with invalid greeting", async () => {
  const mockConn = new MockConn();
  
  // Create a custom factory that queues an invalid greeting
  const connectionFactory = (_options: Deno.ConnectOptions): Promise<Deno.Conn> => {
    mockConn.queueRead("INVALID\n");
    return Promise.resolve(mockConn as Deno.Conn);
  };

  const connection = new MPDConnection({ connectionFactory });

  await assertRejects(
    () => connection.connect(),
    Error,
    "Invalid MPD greeting",
  );
  assertEquals(connection.isConnected(), false);
});

Deno.test("MPDConnection - connect fails when already connected", async () => {
  const mockConn = new MockConn();
  const connection = new MPDConnection({
    connectionFactory: createMockConnectionFactory(mockConn),
  });

  await connection.connect();

  await assertRejects(
    () => connection.connect(),
    Error,
    "Already connected",
  );
});

Deno.test("MPDConnection - sendCommand sends command and receives OK", async () => {
  const mockConn = new MockConn();
  const connection = new MPDConnection({
    connectionFactory: createMockConnectionFactory(mockConn),
  });

  await connection.connect();

  mockConn.clearWriteBuffer();
  mockConn.queueRead("volume: 50\nOK\n");

  const response = await connection.sendCommand("status");

  assertEquals(mockConn.getLastCommand(), "status");
  assertEquals(response.ok, true);
  assertEquals(response.data, "volume: 50");
});

Deno.test("MPDConnection - sendCommand handles ACK error", async () => {
  const mockConn = new MockConn();
  const connection = new MPDConnection({
    connectionFactory: createMockConnectionFactory(mockConn),
  });

  await connection.connect();

  mockConn.clearWriteBuffer();
  mockConn.queueRead("ACK [50@0] {play} No current song\n");

  const response = await connection.sendCommand("play");

  assertEquals(response.ok, false);
  assertEquals(response.error, "No current song");
});

Deno.test("MPDConnection - sendCommand fails when not connected", async () => {
  const connection = new MPDConnection();

  await assertRejects(
    () => connection.sendCommand("status"),
    Error,
    "Not connected",
  );
});

Deno.test("MPDConnection - sendCommandList sends multiple commands", async () => {
  const mockConn = new MockConn();
  const connection = new MPDConnection({
    connectionFactory: createMockConnectionFactory(mockConn),
  });

  await connection.connect();

  mockConn.clearWriteBuffer();
  mockConn.queueRead("OK\n");

  const response = await connection.sendCommandList([
    "clear",
    "add song.mp3",
    "play",
  ]);

  const written = mockConn.getWrittenData();
  assertEquals(written.includes("command_list_begin"), true);
  assertEquals(written.includes("clear"), true);
  assertEquals(written.includes("add song.mp3"), true);
  assertEquals(written.includes("play"), true);
  assertEquals(written.includes("command_list_end"), true);
  assertEquals(response.ok, true);
});

Deno.test("MPDConnection - parseResponse parses key-value pairs", () => {
  const connection = new MPDConnection();
  const response = "volume: 50\nrepeat: 1\nrandom: 0\n";
  
  const parsed = connection.parseResponse(response);
  
  assertEquals(parsed.volume, "50");
  assertEquals(parsed.repeat, "1");
  assertEquals(parsed.random, "0");
});

Deno.test("MPDConnection - parseResponse handles multiple values for same key", () => {
  const connection = new MPDConnection();
  const response = "file: song1.mp3\nfile: song2.mp3\nfile: song3.mp3\n";
  
  const parsed = connection.parseResponse(response);
  
  assertEquals(Array.isArray(parsed.file), true);
  assertEquals(parsed.file, ["song1.mp3", "song2.mp3", "song3.mp3"]);
});

Deno.test("MPDConnection - parseResponse handles empty response", () => {
  const connection = new MPDConnection();
  const parsed = connection.parseResponse("");
  
  assertEquals(Object.keys(parsed).length, 0);
});

Deno.test("MPDConnection - disconnect sends close command", async () => {
  const mockConn = new MockConn();
  const connection = new MPDConnection({
    connectionFactory: createMockConnectionFactory(mockConn),
  });

  await connection.connect();

  mockConn.clearWriteBuffer();
  mockConn.queueRead("OK\n");

  await connection.disconnect();

  assertEquals(mockConn.getLastCommand(), "close");
  assertEquals(connection.isConnected(), false);
});

Deno.test("MPDConnection - disconnect is safe when not connected", async () => {
  const connection = new MPDConnection();
  await connection.disconnect(); // Should not throw
  assertEquals(connection.isConnected(), false);
});

Deno.test("MPDConnection - isConnected returns correct state", async () => {
  const mockConn = new MockConn();
  const connection = new MPDConnection({
    connectionFactory: createMockConnectionFactory(mockConn),
  });

  assertEquals(connection.isConnected(), false);

  await connection.connect();
  assertEquals(connection.isConnected(), true);

  mockConn.queueRead("OK\n");
  await connection.disconnect();
  assertEquals(connection.isConnected(), false);
});
