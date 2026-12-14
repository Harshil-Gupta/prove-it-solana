const byId = id => document.getElementById(id);
const node = (tag, content) => { const item = document.createElement(tag); if (content !== undefined) item.textContent = content; return item; };
const link = (text, url) => { const a = node('a', text); a.href = url; return a; };
const utc = time => new Date(time).toISOString();
const tx = signature => link('Solana transaction', 'https://explorer.solana.com/tx/' + encodeURIComponent(signature));
const formData = form => Object.fromEntries(new FormData(form));
function download(name, value) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }));
  const a = link('', url);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const callForm = byId('call-audit-form');
const callStatus = byId('call-audit-status');
const callTerms = byId('call-audit-terms');
const callSources = byId('call-sources');
const receiptRoot = byId('call-receipt');
const callSection = byId('call-audit');
const auditOrigin = callSection.dataset.apiOrigin || location.origin;

function receiptUrl(id) {
  const url = new URL(location.pathname, location.origin);
  url.searchParams.set('callAudit', id);
  url.hash = 'call-audit';
  return url.href;
}

async function api(path, data) {
  let response;
  try {
    response = await fetch(new URL(path, auditOrigin), {
      credentials: 'omit',
      redirect: 'error',
      ...(data === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }),
    });
  } catch {
    throw new Error('The audit service could not be reached. Try again in a moment.');
  }
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'The audit request failed.');
  return result;
}

function postEvidence(label, post, claim) {
  const card = node('article');
  card.className = 'evidence-card';
  const heading = node('h3', label + ' ');
  heading.append(link('@' + post.author, post.url));
  const excerpt = node('blockquote');
  let offset = 0;
  for (const span of claim.spans) {
    if (span.from < offset) continue;
    excerpt.append(post.text.slice(offset, span.from), node('mark', span.text));
    offset = span.to;
  }
  excerpt.append(post.text.slice(offset));
  card.append(heading, node('p', post.publishedAt + (post.archived ? ' · recorded X embed' : ' · X public embed')), excerpt);
  if (claim.ambiguities.length) card.append(node('p', claim.ambiguities.join(' ')));
  return card;
}

function renderCallSources(root, data) {
  const pair = node('div');
  pair.className = 'evidence-list';
  pair.append(postEvidence('Earlier post', data.original, data.originalClaim), postEvidence('Recap', data.recap, data.recapClaim));
  root.replaceChildren(pair);
}

function showCallReceipt(receipt, published = false) {
  const audit = receipt.audit;
  receiptRoot.replaceChildren(node('h3', 'Follower evidence'));
  const sources = node('div');
  renderCallSources(sources, audit);
  callSources.replaceChildren();
  const cover = audit.exitCoverage;
  receiptRoot.append(sources, node('p', audit.target + '× ' +
    (audit.targetBasis === 'reported' ? 'token price interpretation of the recap' : 'independent price test') +
    ' · Solana mint ' + audit.mint),
    node('p', 'Exit cutoff ' + utc(audit.cutoff) + ' · ' + cover.count + ' indexed swaps across ' +
      cover.pages + ' exit pages. ' + (cover.complete ? 'The index returned all pages for this range.' : 'Exit coverage is partial. ' + cover.issue)));
  if (receipt.parent) receiptRoot.append(link('Open the original receipt', receiptUrl(receipt.parent)));
  if (audit.challenge) receiptRoot.append(node('p', audit.challenge.detail + ' Delays: ' + audit.challenge.matchedDelays.join(', ') + ' min.'), tx(audit.challenge.signature));

  const grid = node('div');
  grid.className = 'evidence-list';
  for (const row of audit.entries) {
    const item = node('article');
    item.className = 'evidence-card';
    item.append(node('h4', row.delay + ' min after the earlier post'), node('p', row.reason));
    if (row.entryCoverage) {
      item.append(node('p', utc(row.from) + ' to ' + utc(row.to) + ' · ' + row.entryCoverage.count + ' indexed swaps.'));
    }
    if (row.entry) {
      const buy = node('p', 'First indexed buy at $' + Number(row.entry.priceUsd).toPrecision(6) + ' · ' + utc(row.entry.at) + ' ');
      buy.append(tx(row.entry.signature));
      item.append(buy);
    }
    if (row.exit) {
      const proceeds = Number(row.exit.sellProceedsUsd);
      const ratio = proceeds / Number(row.exit.soldTokens) / Number(row.entry.priceUsd);
      const sell = node('p', ratio.toFixed(2) + '× across these trades · ' +
        proceeds.toLocaleString('en-US', { style:'currency', currency:'USD' }) + ' gross sale · ' + utc(row.exit.at) + ' ');
      sell.append(tx(row.exit.signature));
      item.append(sell, node('p', row.sizeSale ? 'One observed sale met $5,000 gross.' : '$5,000 gross remains uncorroborated in this sample.'));
    }
    grid.append(item);
  }
  const attribution = node('p', 'These trades are discrete observations. A personal fill remains unknown. ');
  attribution.append(link('Market data by CoinGecko API', 'https://www.coingecko.com/en/api/'));
  receiptRoot.append(grid, attribution);
  const controls = node('div');
  controls.className = 'choices';
  const save = node('button', 'Download evidence JSON');
  save.onclick = () => download('prove-it-call-audit.json', receipt);
  controls.append(save);
  receiptRoot.append(controls);
  if (!published) {
    const publish = node('button', 'Publish call receipt');
    publish.onclick = async () => {
      publish.disabled = true;
      try {
        await api('/api/call-receipts/' + receipt.id + '/publish', {});
        showCallReceipt(receipt, true);
        callStatus.replaceChildren(link('Open public call receipt', receiptUrl(receipt.id)));
      } catch (error) {
        callStatus.textContent = error.message;
        publish.disabled = false;
      }
    };
    controls.append(publish);
    return;
  }
  const challenge = node('form');
  const label = node('label', 'Overlooked sell transaction');
  const signature = node('input');
  signature.required = true;
  signature.maxLength = 88;
  label.append(signature);
  const verify = node('button', 'Verify and draft revision');
  challenge.append(label, verify);
  challenge.onsubmit = async event => {
    event.preventDefault();
    verify.disabled = true;
    callStatus.textContent = 'Checking the submitted sell against the original evidence.';
    try {
      const child = await api('/api/call-receipts/' + receipt.id + '/challenge', { signature: signature.value.trim() });
      showCallReceipt(child);
      callStatus.textContent = 'Revision drafted. Publish it to create a separate public link.';
    } catch (error) {
      callStatus.textContent = error.message;
      verify.disabled = false;
    }
  };
  receiptRoot.append(challenge);
}

byId('call-preview').onclick = async event => {
  const button = event.currentTarget;
  if (![callForm.elements.originalUrl, callForm.elements.recapUrl].every(input => input.reportValidity())) return;
  button.disabled = true;
  callTerms.hidden = callTerms.disabled = true;
  callStatus.textContent = 'Reading the two public X posts.';
  try {
    const found = await api('/api/call-audit/preview', formData(callForm));
    renderCallSources(callSources, found);
    const proposed = found.recapClaim;
    const reported = proposed.kind === 'recap' && proposed.multiple && !proposed.strictGain &&
      /\b(?:since|after|from)\s+(?:(?:my|our|the|original)\s+)?(?:call|alert|signal)\b/i.test(found.recap.text);
    callForm.elements.basis.value = reported ? 'reported' : 'independent';
    callForm.elements.multiple.value = reported ? proposed.multiple : '';
    callForm.elements.mint.value = found.suggestedMint ?? '';
    callForm.elements.reviewed.checked = false;
    callTerms.hidden = callTerms.disabled = false;
    callStatus.textContent = reported ? 'Confirm the mint and target before searching trades.'
      : 'Set an independent price target for these timestamps.';
  } catch (error) { callStatus.textContent = error.message; }
  finally { button.disabled = false; }
};
function examplePair(original, recap) {
  callForm.elements.originalUrl.value = original;
  callForm.elements.recapUrl.value = recap;
  byId('call-preview').click();
}
byId('call-example').onclick = () => examplePair(
  'https://x.com/blockchainbob/status/2120480689804214432', 'https://x.com/blockchainbob/status/2120521406899482862');
byId('call-market-cap-example').onclick = () => examplePair(
  'https://x.com/solhousesignals/status/2125223354785235443', 'https://x.com/solhousesignals/status/2125279819097067937');
for (const input of [callForm.elements.originalUrl, callForm.elements.recapUrl]) {
  input.oninput = () => {
    callTerms.hidden = callTerms.disabled = true;
    callSources.replaceChildren();
  };
}
callForm.onsubmit = async event => {
  event.preventDefault();
  const fields = formData(callForm);
  callTerms.disabled = true;
  callStatus.textContent = 'Checking historical entry and exit trades across Solana pools.';
  try {
    const result = await api('/api/call-audit', fields);
    showCallReceipt(result);
    callStatus.textContent = 'Investigation complete. You can publish the evidence when ready.';
  } catch (error) { callStatus.textContent = error.message; }
  finally { callTerms.disabled = false; }
};
const publicReceipt = new URLSearchParams(location.search).get('callAudit');
function openCallAudit() {
  byId('workflow-tools').hidden = false;
  callSection.open = true;
  callSection.scrollIntoView();
}
function openCallAuditFromHash() {
  if (location.hash === '#call-audit') openCallAudit();
}
window.addEventListener('hashchange', openCallAuditFromHash);
openCallAuditFromHash();

async function readPublicReceipt(id) {
  const snapshot = callSection.dataset.exampleReceipt;
  if (snapshot && id === callSection.dataset.exampleId) {
    try {
      const response = await fetch(snapshot, { redirect: 'error' });
      if (response.ok) {
        const saved = await response.json();
        if (saved.id === id && saved.audit?.entries?.length) return saved;
      }
    } catch { /* The published receipt is also available from the audit API. */ }
  }
  return api('/api/call-receipts/' + id);
}
if (publicReceipt && /^[0-9a-f-]{36}$/.test(publicReceipt)) {
  openCallAudit();
  callStatus.textContent = 'Loading published evidence.';
  readPublicReceipt(publicReceipt).then(result => {
    showCallReceipt(result, true);
    callStatus.textContent = '';
  })
    .catch(error => { callStatus.textContent = error.message; });
}
