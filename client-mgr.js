#!/usr/bin/env node

const fs = require('node:fs');
const path = require('node:path');
const readline = require('node:readline');
const crypto = require('node:crypto');

const DB_FILE = path.join(__dirname, 'clients.json');

function loadDB() {
    if (!fs.existsSync(DB_FILE)) {
        fs.writeFileSync(DB_FILE, JSON.stringify([], null, 2));
        return [];
    }
    try {
        const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
        if (!Array.isArray(parsed)) {
            throw new Error('Database root is not an array');
        }
        return parsed;
    } catch (err) {
        console.error(`Error: Failed to parse ${DB_FILE} (${err.message}).`);
        console.error('Refusing to overwrite corrupted data. Fix or back up clients.json first.');
        process.exit(1);
    }
}

function saveDB(data) {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

function escapeCSV(val) {
    let str = (val ?? '').toString();
    if (/^[=+\-@\t\r]/.test(str)) {
        str = `'${str}`;
    }
    return `"${str.replace(/"/g, '""')}"`;
}

const [, , command, ...args] = process.argv;

switch (command) {
    case 'list': {
        const clients = loadDB();
        if (clients.length === 0) {
            console.log('No clients found.');
        } else {
            console.table(clients);
        }
        break;
    }

    case 'add': {
        const rl = readline.createInterface({
            input: process.stdin,
            output: process.stdout
        });
        rl.question('Client Name: ', (name) => {
            rl.question('Email / Contact: ', (contact) => {
                rl.question('Service / Project: ', (project) => {
                    const clients = loadDB();
                    const newClient = {
                        id: crypto.randomUUID().slice(0, 8),
                        name: name.trim(),
                        contact: contact.trim(),
                        project: project.trim(),
                        addedAt: new Date().toISOString()
                    };
                    clients.push(newClient);
                    saveDB(clients);
                    console.log(`\nClient "${newClient.name}" added successfully (ID: ${newClient.id})`);
                    rl.close();
                });
            });
        });
        break;
    }

    case 'search': {
        const query = args.join(' ').trim().toLowerCase();
        if (!query) {
            console.log('Please provide a search term. Usage: node client-mgr.js search <name>');
            process.exit(1);
        }
        const clients = loadDB();
        const results = clients.filter(c =>
            (c.name ?? '').toString().toLowerCase().includes(query) ||
            (c.project ?? '').toString().toLowerCase().includes(query)
        );
        if (results.length === 0) {
            console.log(`No clients matching "${query}".`);
        } else {
            console.table(results);
        }
        break;
    }

    case 'delete': {
        const id = args[0];
        if (!id) {
            console.log('Please provide a client ID. Usage: node client-mgr.js delete <id>');
            process.exit(1);
        }
        let clients = loadDB();
        const initialLength = clients.length;
        clients = clients.filter(c => c.id !== id);
        if (clients.length === initialLength) {
            console.log(`Client with ID "${id}" not found.`);
        } else {
            saveDB(clients);
            console.log(`Client ${id} deleted.`);
        }
        break;
    }

    case 'export': {
        const clients = loadDB();
        if (clients.length === 0) {
            console.log('No clients to export.');
            break;
        }
        const headers = ['id', 'name', 'contact', 'project', 'addedAt'];
        const csvRows = [
            headers.join(','),
            ...clients.map(c => headers.map(h => escapeCSV(c[h])).join(','))
        ];
        const exportPath = path.join(__dirname, 'clients.csv');
        fs.writeFileSync(exportPath, csvRows.join('\n'));
        console.log(`Successfully exported ${clients.length} clients to:\n${exportPath}`);
        break;
    }

    default:
        console.log(`
Derrick's Client Manager Utility
Usage:
  node client-mgr.js list                 - List all clients
  node client-mgr.js add                  - Interactive prompt to add a client
  node client-mgr.js search <query>       - Search clients by name or project
  node client-mgr.js delete <id>          - Delete a client by ID
  node client-mgr.js export               - Export all clients to clients.csv
        `);
}
