// Tests which page addresses may be requested, with a fake name resolution.
import assert from "node:assert/strict";
import dns from "node:dns/promises";
import { afterEach, mock, test } from "node:test";
import { isSafeUrl } from "../isSafeUrl.ts";

afterEach(() => mock.restoreAll());

function resolveTo(...addresses: string[]): void {
  mock.method(dns, "lookup", async () => addresses.map(address => ({ address, family: address.includes(":") ? 6 : 4 })));
}

test("accepts public web addresses", async () => {
  resolveTo("93.184.216.34", "2606:2800:220:1:248:1893:25c8:1946");
  assert.equal(await isSafeUrl("https://example.com/a"), true);
  assert.equal(await isSafeUrl("http://example.com/a"), true);
  assert.equal(await isSafeUrl("http://93.184.216.34/"), true);
});

test("refuses local and private addresses written in the URL", async () => {
  for (const url of [
    "http://127.0.0.1:3000/api", "http://0x7f.1/", "http://10.1.2.3/", "http://172.16.0.1/", "http://192.168.1.1/",
    "http://169.254.169.254/latest/meta-data", "http://100.64.0.1/", "http://0.0.0.0/", "http://224.0.0.1/",
    "http://[::1]/", "http://[::]/", "http://[fd00::1]/", "http://[fe80::1]/", "http://[::ffff:127.0.0.1]/",
    "http://[::ffff:10.0.0.1]/",
  ]) {
    assert.equal(await isSafeUrl(url), false, url);
  }
});

test("refuses a name that resolves to any private address, localhost included", async () => {
  resolveTo("127.0.0.1", "::1");
  assert.equal(await isSafeUrl("http://localhost/"), false);
  resolveTo("93.184.216.34", "192.168.0.10");
  assert.equal(await isSafeUrl("https://news.example.com/"), false);
  resolveTo();
  assert.equal(await isSafeUrl("https://news.example.com/"), false);
});

test("refuses other schemes, credentials, and text that is not an address", async () => {
  resolveTo("93.184.216.34");
  for (const url of ["file:///etc/passwd", "ftp://example.com/a", "https://user:pw@example.com/", "nonsense"]) {
    assert.equal(await isSafeUrl(url), false, url);
  }
});
