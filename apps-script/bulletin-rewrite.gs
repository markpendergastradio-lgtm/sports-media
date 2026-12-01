/**
 * Global Academy – Sports Bulletin Rewrite
 * Receives rewrites from bulletin.html on the Sports Media site.
 * Each student's rewrite becomes a Google Doc in the "Bulletin Rewrites"
 * folder in your Drive, and a row in the log sheet. If the same student
 * sends again for the same bulletin, their doc is updated, not duplicated.
 */

const FOLDER_NAME = 'Bulletin Rewrites';
const LOG_NAME = 'Bulletin Rewrites – Log';

/** Run once from the editor to create the folder and log sheet and grant permissions. */
function setup() {
  Logger.log('Folder: ' + getFolder_().getUrl());
  Logger.log('Log sheet: ' + getLog_().getUrl());
}

function doGet() {
  return ContentService.createTextOutput('Bulletin Rewrite receiver is running.');
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const d = JSON.parse(e.postData.contents);
    const name = String(d.name || '').trim().slice(0, 80);
    const text = String(d.text || '').slice(0, 20000);
    const bulletin = String(d.bulletin || 'Fix Radio Sport').slice(0, 120);
    if (!name || !text.trim()) return json_({ ok: false, error: 'Name and script are both needed.' });

    const words = text.replace(/\[[^\]]*\]/g, ' ').trim().split(/\s+/).filter(String).length;
    const secs = Math.round(words / 3);
    const readTime = Math.floor(secs / 60) + ':' + ('0' + (secs % 60)).slice(-2);
    const now = new Date();
    const stamp = Utilities.formatDate(now, 'Europe/London', 'd MMM yyyy, HH:mm');

    const sh = getLog_().getSheets()[0];
    const key = (bulletin + '|' + name).toLowerCase();
    const rows = sh.getDataRange().getValues();
    let rowIdx = -1, doc = null;
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][6]).toLowerCase() === key) { rowIdx = i + 1; break; }
    }
    if (rowIdx > 0) {
      try { doc = DocumentApp.openById(String(rows[rowIdx - 1][7])); } catch (err) { doc = null; }
    }
    const title = 'Bulletin Rewrite – ' + bulletin + ' – ' + name;
    if (!doc) {
      doc = DocumentApp.create(title);
      DriveApp.getFileById(doc.getId()).moveTo(getFolder_());
    } else {
      doc.setName(title);
    }

    const body = doc.getBody();
    body.clear();
    const h = body.getParagraphs()[0];
    h.setText(title);
    h.setHeading(DocumentApp.ParagraphHeading.HEADING1);
    h.editAsText().setForegroundColor('#2e6fa7');
    const m = body.appendParagraph('Student: ' + name + '   ·   Sent: ' + stamp + '   ·   ' + words + ' words (about ' + readTime + ' read time)');
    m.setHeading(DocumentApp.ParagraphHeading.NORMAL);
    m.editAsText().setForegroundColor('#4e6b76').setFontSize(10);
    text.split(/\n/).forEach(function (line) {
      const p = body.appendParagraph(line);
      p.setHeading(DocumentApp.ParagraphHeading.NORMAL);
      p.editAsText().setForegroundColor('#12313f').setFontSize(12);
      if (/^\s*\[clip/i.test(line)) p.editAsText().setBold(true).setForegroundColor('#49a5ab');
    });
    doc.saveAndClose();

    const url = doc.getUrl();
    const link = '=HYPERLINK("' + url + '","Open doc")';
    const row = [now, name, bulletin, words, readTime, link, key, doc.getId()];
    if (rowIdx > 0) sh.getRange(rowIdx, 1, 1, row.length).setValues([row]);
    else sh.appendRow(row);

    return json_({ ok: true, updated: rowIdx > 0 });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function getFolder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('FOLDER_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  const folder = DriveApp.createFolder(FOLDER_NAME);
  props.setProperty('FOLDER_ID', folder.getId());
  return folder;
}

function getLog_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('LOG_ID');
  if (id) { try { return SpreadsheetApp.openById(id); } catch (e) {} }
  const ss = SpreadsheetApp.create(LOG_NAME);
  const sh = ss.getSheets()[0];
  sh.setName('Rewrites');
  sh.appendRow(['Last sent', 'Student', 'Bulletin', 'Words', 'Read time', 'Google Doc', 'key', 'doc id']);
  sh.getRange(1, 1, 1, 8).setFontWeight('bold').setBackground('#2e6fa7').setFontColor('#ffffff');
  sh.setFrozenRows(1);
  sh.hideColumns(7, 2);
  DriveApp.getFileById(ss.getId()).moveTo(getFolder_());
  props.setProperty('LOG_ID', ss.getId());
  return ss;
}
