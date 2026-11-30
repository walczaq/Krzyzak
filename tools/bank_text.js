// Concatenates bank files in order (the order defines bank indices; only append).
const fs = require('fs'), path = require('path');
module.exports = function bankText() {
  const dir = path.join(__dirname, '..', 'src', 'bank');
  return fs.readdirSync(dir).filter(f => f.endsWith('.txt')).sort().map(f => fs.readFileSync(path.join(dir, f), 'utf8').trim()).join('\n');
};
module.exports.retired = function retiredText() {
  return fs.readFileSync(path.join(__dirname, '..', 'src', 'retired.txt'), 'utf8');
};
