#!/usr/bin/env node
/**
 * n8n MCP Server - Main Entry Point
 * 
 * This file serves as the entry point for the n8n MCP Server,
 * which allows AI assistants to interact with n8n workflows through the MCP protocol.
 */

import express from 'express';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { loadEnvironmentVariables } from './config/environment.js';
import { configureServer } from './config/server.js';
import { authMiddleware } from './config/auth.js';
import { JSONRPCResponse, JSONRPCMessage } from '@modelcontextprotocol/sdk/types.js';

// Load environment variables
loadEnvironmentVariables();

const PORT = process.env.PORT || 8000;

/**
 * Main function to start the n8n MCP Server
 */
async function main() {
  try {
    console.error('Starting n8n MCP Server...');

    // Create and configure the MCP server instance.
    // This instance is long-lived and handles all incoming requests.
    const server = await configureServer();
    server.onerror = (error: unknown) => console.error('[MCP Error]', error);

    // Create an Express app
    const app = express();

    // Apply middleware: authentication and JSON body parsing
    app.use(authMiddleware);
    app.use(express.json());

    // A single endpoint to handle all stateless JSON-RPC requests
    app.post('/api', async (req, res) => {
      const request = req.body;

      // Basic validation for a JSON-RPC request
      if (!request || typeof request.method !== 'string') {
        return res.status(400).json({
          jsonrpc: '2.0',
          id: request?.id || null,
          error: { code: -32600, message: 'Invalid Request' },
        });
      }

      // Create a temporary, in-memory transport pair for this single request
      const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

      // The server listens on its end of the transport pair
      await server.connect(serverTransport);

      // We'll capture the response from the server here
      let response: JSONRPCMessage | undefined;
      clientTransport.onmessage = (message) => {
        // We only care about responses (success or error), not notifications
        if ('id' in message) {
          response = message;
        }
      };

      try {
        // The client sends the request and immediately starts listening
        await clientTransport.start();
        await clientTransport.send(request);

        // A short wait for the server to process and respond.
        // In-memory transport is near-instantaneous.
        await new Promise(resolve => setTimeout(resolve, 50));

        if (response) {
          res.status(200).json(response);
        } else {
          // This case might occur if the server doesn't respond in time
          // or if it's a notification with no response.
          res.status(204).send();
        }
      } catch (error) {
        console.error('Error processing request:', error);
        res.status(500).json({
          jsonrpc: '2.0',
          id: request.id,
          error: { code: -32000, message: 'Internal server error' },
        });
      } finally {
        // Clean up the temporary transports
        await clientTransport.close();
        await server.close(); // Disconnects the server from its transport
      }
    });

    // Start the HTTP server
    const httpServer = app.listen(PORT, () => {
      console.error(`n8n MCP Server running on http://localhost:${PORT}`);
      console.error('Stateless JSON-RPC endpoint available at POST /api');
    });

    // Set up clean shutdown for the main process
    process.on('SIGINT', () => {
      console.error('Shutting down n8n MCP Server...');
      httpServer.close(() => {
        console.error('Server shut down.');
        process.exit(0);
      });
    });

  } catch (error) {
    console.error('Failed to start n8n MCP Server:', error);
    process.exit(1);
  }
}

// Start the server
main().catch(console.error);
