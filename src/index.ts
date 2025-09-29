#!/usr/bin/env node
/**
 * n8n MCP Server - Main Entry Point
 * 
 * This file serves as the entry point for the n8n MCP Server,
 * which allows AI assistants to interact with n8n workflows through the MCP protocol.
 */

import express from 'express';
import { SSEServerTransport } from '@modelcontextprotocol/sdk/server/sse.js';
import { loadEnvironmentVariables } from './config/environment.js';
import { configureServer } from './config/server.js';
import { authMiddleware } from './config/auth.js';

// Load environment variables
loadEnvironmentVariables();

const PORT = process.env.PORT || 8000;

/**
 * Main function to start the n8n MCP Server
 */
async function main() {
  try {
    console.error('Starting n8n MCP Server...');

    // Create and configure the MCP server
    const server = await configureServer();
    server.onerror = (error: unknown) => console.error('[MCP Error]', error);

    // Create an Express app
    const app = express();

    // Apply the authentication middleware to all routes
    app.use(authMiddleware);
    app.use(express.json());

    // Set up the SSE transport endpoint
    app.get('/v1/mcp', async (req, res) => {
      const transport = new SSEServerTransport('/v1/mcp/messages', res);
      await server.connect(transport);
      await transport.start();
    });

    // Set up the POST endpoint for receiving messages
    app.post('/v1/mcp/messages', async (req, res) => {
      // The SDK connects a single transport at a time.
      const transport = server.transport as SSEServerTransport | undefined;
      if (transport && transport.handlePostMessage) {
        await transport.handlePostMessage(req, res);
      } else {
        res.status(404).send('No active or compatible SSE transport found');
      }
    });

    // Start the server
    const httpServer = app.listen(PORT, () => {
      console.error(`n8n MCP Server running on http://localhost:${PORT}`);
    });

    // Set up clean shutdown
    process.on('SIGINT', async () => {
      console.error('Shutting down n8n MCP Server...');
      await server.close();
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
