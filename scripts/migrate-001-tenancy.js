#!/usr/bin/env node
const path = require('path');
const scriptPath = path.resolve(__dirname, '../server/scripts/migrate-001-tenancy.js');
require(scriptPath);
