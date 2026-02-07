# Agent Guidelines for MPD Client Codebase

This document provides essential information for AI coding agents working on
this Deno-based MPD (Music Player Daemon) client library.

## Technology Stack

- **Runtime**: Deno 2.3.1+
- **Language**: TypeScript 5.8+ (via Deno, no tsconfig.json needed)
- **Dependencies**: `@std/assert@1.0.13` (JSR) for testing only
- **No build step required** - TypeScript runs directly in Deno

## Commands

### Development

```bash
deno task dev          # Run main.ts with hot reload and network permissions
```

### Testing

```bash
deno task test         # Run all tests
deno test <file>       # Run a specific test file
deno test --filter "test name"  # Run tests matching pattern
```

### Formatting & Linting

```bash
deno fmt              # Format all files (uses Deno defaults)
deno lint             # Lint all files (uses Deno defaults)
deno check main.ts    # Type-check without running
```

## Project Structure

```
├── main.ts                # Example usage/entry point
├── mpd-client.ts          # High-level MPD client API
├── mpd-client.test.ts     # MPDClient tests
├── mpd-connection.ts      # Low-level TCP protocol handling
├── mpd-connection.test.ts # MPDConnection tests
├── test-utils.ts          # Mock TCP connection for testing
└── deno.json             # Configuration and tasks
```

**Architecture**: Two-layer separation of concerns

- `MPDConnection`: Low-level TCP protocol, command/response handling
- `MPDClient`: High-level business logic, convenience methods

## Code Style Guidelines

### Formatting

- **Indentation**: 2 spaces (no tabs)
- **Quotes**: Double quotes for strings
- **Semicolons**: Always use semicolons
- **Line endings**: Unix-style (LF)
- **Trailing commas**: Use in multi-line arrays/objects

### Imports

```typescript
// Always use .ts extension (Deno requirement)
import { MPDClient } from "./mpd-client.ts";
import { MPDConnection, type MPDConnectionConfig } from "./mpd-connection.ts";

// Use 'type' keyword for type-only imports
import type { SomeType } from "./types.ts";

// External packages use JSR specifiers
import { assertEquals, assertRejects } from "@std/assert";
```

**Import Order**:

1. External dependencies (JSR packages)
2. Local modules (relative imports)
3. Type-only imports last (if separated)

### Types

**Always use explicit types for**:

- All public method parameters and return types
- Interface definitions for configurations and responses
- Exported functions and classes

```typescript
// Interfaces for public APIs
export interface MPDConnectionConfig {
  host?: string;
  port?: number;
  password?: string;
}

// Explicit return types
async connect(): Promise<void> {
  // implementation
}

// Type annotations for parameters
setVolume(volume: number): Promise<void> {
  // implementation
}
```

**Type patterns**:

- Use `interface` for object shapes (preferred over `type`)
- Use optional properties with `?` for config objects
- Use union types for flexible returns: `string | string[]`
- Leverage Deno built-in types: `Deno.Conn`, `Deno.ConnectOptions`

### Naming Conventions

- **Classes**: PascalCase - `MPDClient`, `MPDConnection`
- **Interfaces**: PascalCase with descriptive suffixes - `MPDConfig`,
  `MPDResponse`
- **Methods**: camelCase, verb-based - `connect()`, `sendCommand()`,
  `currentSong()`
- **Variables**: camelCase, descriptive - `connection`, `response`, `mockConn`
- **Private members**: Use `private` keyword, camelCase (no underscore prefix)
- **Files**: kebab-case - `mpd-client.ts`, `test-utils.ts`
- **Test files**: `*.test.ts` suffix

### Error Handling

**Always**:

- Throw errors using `throw new Error(message)`
- Use template literals for dynamic error messages
- Validate input early and fail fast
- Add context when re-throwing errors

```typescript
// Input validation
if (volume < 0 || volume > 100) {
  throw new Error("Volume must be between 0 and 100");
}

// State validation
if (!this.connected || !this.conn) {
  throw new Error("Not connected to MPD server");
}

// Command failures
if (!response.ok) {
  throw new Error(`Status command failed: ${response.error}`);
}

// Error wrapping with context
try {
  await this.conn.write(data);
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  throw new Error(`Failed to connect to MPD server: ${message}`);
}

// Graceful cleanup (ignore errors)
try {
  await this.sendCommand("close");
} catch {
  // Ignore errors on disconnect
} finally {
  this.cleanup();
}
```

### Async Patterns

- Use `async/await` exclusively (no raw Promises or callbacks)
- Always annotate async return types: `Promise<void>`, `Promise<MPDResponse>`
- All I/O operations must be async
- Handle errors at appropriate levels

## Testing Guidelines

### Test Framework

- Use Deno's built-in test runner
- Use `@std/assert` for assertions

### Test Structure

```typescript
Deno.test("ClassName - method does something", async () => {
  // Arrange - setup mocks and test data
  const mockConn = new MockConn();
  const { client, connection } = createTestClient(mockConn);

  // Act - perform the operation
  await connection.connect();
  mockConn.queueRead("response\n");
  const result = await client.status();

  // Assert - verify results
  assertEquals(result.state, "play");
});
```

### Test Naming

Pattern: `"ClassName - method description of behavior"`

Examples:

- `"MPDClient - status returns parsed status"`
- `"MPDConnection - connect establishes connection"`
- `"MPDClient - setVolume validates volume range (too low)"`

### Mocking

- Use `MockConn` class from `test-utils.ts` for TCP mocking
- Use `createMockConnectionFactory()` for dependency injection
- Queue responses with `mockConn.queueRead(data)`
- Verify writes with `mockConn.getWritten()`
- Never make real network calls in tests

### Error Testing

```typescript
await assertRejects(
  async () => await client.setVolume(-1),
  Error,
  "Volume must be between 0 and 100",
);
```

## Design Patterns

### Dependency Injection

Enable testability through constructor injection:

```typescript
constructor(config: MPDConnectionConfig = {}) {
  this.connectionFactory = config.connectionFactory || Deno.connect;
}
```

### Factory Pattern

Provide convenient static factory methods:

```typescript
static async connect(config: MPDConfig = {}): Promise<{ 
  client: MPDClient; 
  connection: MPDConnection 
}> {
  const connection = new MPDConnection(config);
  await connection.connect();
  return { client, connection };
}
```

### Configuration Objects

Use optional configuration with sensible defaults:

```typescript
constructor(config: MPDConnectionConfig = {}) {
  this.host = config.host || "localhost";
  this.port = config.port || 6600;
  this.password = config.password;
}
```

## Best Practices

1. **Keep it simple** - Avoid unnecessary abstractions or dependencies
2. **Type everything** - All public APIs must have explicit types
3. **Test thoroughly** - Write tests for all public methods and error cases
4. **Fail fast** - Validate input early, throw clear errors
5. **Document for users** - Update README.md for API changes
6. **Separation of concerns** - Respect the two-layer architecture
7. **Use Deno idioms** - Prefer Deno native APIs over polyfills
8. **No magic** - Explicit over implicit

## Common Tasks

### Adding a new MPD command

1. Add method to `MPDClient` class in `mpd-client.ts`
2. Use `this.connection.sendCommand()` for communication
3. Validate input parameters
4. Parse response with `this.connection.parseResponse()` if needed
5. Add tests in `mpd-client.test.ts`
6. Update README.md API reference

### Adding a new feature

1. Determine if it belongs in `MPDConnection` (protocol) or `MPDClient`
   (business logic)
2. Write tests first (TDD approach recommended)
3. Implement with proper error handling
4. Update documentation

### Debugging

- Check test output: `deno task test`
- Use `console.log()` for debugging (remove before committing)
- Run with watch mode: `deno task dev`
