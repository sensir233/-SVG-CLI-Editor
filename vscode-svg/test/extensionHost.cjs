const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const vscode = require("vscode");
const { SvgFileDecorationProvider } = require("../out/fileDecoration/SvgFileDecorationProvider");

exports.run = async function run() {
  const extension = vscode.extensions.getExtension("lab2.svg-outline-badge");
  assert.ok(extension, "development extension is installed");
  await extension.activate();
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "svg-host-fixture-"));
  const file = path.join(root, "demo.svg");
  await fs.writeFile(file, '<svg><g id="flow"><rect id="start"/><text>hello</text></g></svg>');
  await fs.writeFile(path.join(root, "note.txt"), "plain text");
  await fs.mkdir(path.join(root, "folder"));
  await fs.mkdir(path.join(root, "fake.svg"));
  const before = await fs.readFile(file, "utf8");
  const decoration = new SvgFileDecorationProvider();
  for (const [name, badge] of [["demo.svg", "[]"], ["note.txt", undefined],
    ["folder", undefined], ["fake.svg", undefined]]) {
    const result = await decoration.provideFileDecoration(vscode.Uri.file(path.join(root, name)));
    assert.equal(result?.badge, badge);
  }
  assert.equal(await fs.readFile(file, "utf8"), before);
  console.log("PASS file decorations: svg, plain file, directory, .svg directory; contents unchanged");

  const document = await vscode.workspace.openTextDocument(vscode.Uri.file(file));
  await vscode.window.showTextDocument(document);
  const symbols = () => vscode.commands.executeCommand("vscode.executeDocumentSymbolProvider", document.uri);
  const tree = await symbols();
  assert.equal(tree[0].name, "svg");
  assert.equal(tree[0].children[0].name, "g#flow");
  const rect = tree[0].children[0].children[0];
  assert.equal(rect.name, "rect#start");
  assert.equal(tree[0].children[0].children[1].name, "text");
  assert.equal(document.getText(rect.selectionRange), "rect");
  assert.ok(rect.range.contains(rect.selectionRange));
  console.log("PASS registered symbol provider: hierarchy, labels, source selection range");

  async function replace(source) {
    const edit = new vscode.WorkspaceEdit();
    edit.replace(document.uri, new vscode.Range(document.positionAt(0), document.positionAt(document.getText().length)), source);
    assert.equal(await vscode.workspace.applyEdit(edit), true);
    return symbols();
  }
  const edited = await replace('<svg><g id="flow"><rect id="edited"/><circle/></g></svg>');
  assert.deepEqual(edited[0].children[0].children.map(n => n.name), ["rect#edited", "circle"]);
  console.log("PASS unsaved edits: new id and inserted element returned by host symbol query");
  await replace("<svg><g><rect");
  const recovered = await replace('<svg><rect id="a&#98;&#x63;"/></svg>');
  assert.equal(recovered[0].children[0].name, "rect#abc");
  console.log("PASS incomplete XML: provider survives and recovers; numeric id entities decoded");
  await vscode.commands.executeCommand("workbench.action.revertAndCloseActiveEditor");
  console.log(`PASS Extension Host integration on VSCode ${vscode.version}`);
};
