import { describe, it, expect } from 'vitest'
import { sourcesFromPubHtml } from './pubhtml'

const BASE = 'https://docs.google.com/spreadsheets/d/e/2PACX-abc'
const html = `
items.push({name: "Organisation", pageUrl: "https:\\/\\/x\\/pubhtml\\/sheet?headers\\x3dfalse&gid=1946755378", gid: "1946755378", initialSheet: true});
items.push({name: "Internal Systems", pageUrl: "https:\\/\\/x?gid=245033582", gid: "245033582"});
items.push({name: "Deadline sorting", pageUrl: "https:\\/\\/x?gid=5", gid: "5"});
`

describe('sourcesFromPubHtml', () => {
  it('maps each tab to its published CSV url and skips the old Deadline sorting tab', () => {
    expect(sourcesFromPubHtml(html, `${BASE}/pubhtml`)).toEqual({
      tabs: {
        Organisation: `${BASE}/pub?gid=1946755378&single=true&output=csv`,
        'Internal Systems': `${BASE}/pub?gid=245033582&single=true&output=csv`,
      },
    })
  })
  it('accepts the url with trailing parameters and returns no tabs for an unrelated page', () => {
    expect(Object.keys(sourcesFromPubHtml(html, `${BASE}/pubhtml?widget=true`).tabs)).toHaveLength(2)
    expect(sourcesFromPubHtml('<html></html>', `${BASE}/pubhtml`)).toEqual({ tabs: {} })
  })
})
