import fs from 'fs';

async function testBridgeIntegrity() {
  const content = fs.readFileSync('./vigo-store/scripts/whatsapp-web-bridge.mjs', 'utf-8');
  console.log('File size:', content.length, 'bytes');

  // Check required dependencies and exports
  const checks = [
    'makeWASocket',
    'useMultiFileAuthState',
    'fetchLatestWaWebVersion',
    'GROQ_API_KEY',
    'SUPABASE_URL',
    'SUPABASE_SERVICE_ROLE_KEY',
    'restoreSessionFromCloud',
    'backupSessionToCloud',
    'startWhatsAppBot',
    'getLiveCatalogAndPrompt',
    'callGroqAI',
    '/status',
    '/pair-code',
    '/api/qr',
  ];

  for (const c of checks) {
    if (!content.includes(c)) {
      console.error(`❌ Missing check: ${c}`);
      process.exit(1);
    } else {
      console.log(`✓ Passed: ${c}`);
    }
  }

  console.log('\n🎉 ALL BRIDGE INTEGRITY CHECKS PASSED!');
}

testBridgeIntegrity();
