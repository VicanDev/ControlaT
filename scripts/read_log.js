const fs = require('fs');
try {
  const content = fs.readFileSync('c:\\Users\\victo\\Documents\\TrackerGastos\\.agent_log.txt', 'utf16le');
  console.log(content);
} catch (e) {
  console.error(e);
}
