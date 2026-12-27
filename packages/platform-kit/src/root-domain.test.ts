import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { reportMissingRootDomain, rootDomainProblem } from "./root-domain";

describe("D-144, decision 33: ROOT_DOMAIN is required in production", () => {
  it("is a problem only in production, and only when it is missing or blank", () => {
    for (const ROOT_DOMAIN of [undefined, "", "  "]) assert.match(rootDomainProblem({ NODE_ENV: "production", ROOT_DOMAIN }) ?? "", /^ROOT_DOMAIN is required/);
    assert.equal(rootDomainProblem({ NODE_ENV: "production", ROOT_DOMAIN: "shops.example" }), null);
    assert.equal(rootDomainProblem({ NODE_ENV: "development" }), null);
    assert.equal(rootDomainProblem({ NODE_ENV: "test" }), null);
    assert.equal(rootDomainProblem({}), null);
  });

  it("is written once to the server log, and never stops the server", () => {
    const lines: string[] = [];
    reportMissingRootDomain({ NODE_ENV: "production" }, (line) => void lines.push(line));
    reportMissingRootDomain({ NODE_ENV: "production", ROOT_DOMAIN: "shops.example" }, (line) => void lines.push(line));
    reportMissingRootDomain({ NODE_ENV: "development" }, (line) => void lines.push(line));
    assert.equal(lines.length, 1);
    assert.match(lines[0]!, /ROOT_DOMAIN is required/);
  });
});
