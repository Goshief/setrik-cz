import {describe,expect,it} from "vitest";
import {aliasKey,normalizeAliases,parseGeneratedAliases,validAliasSlug} from "./seoAliasRules";
describe("SEO alias rules",()=>{
 it("deduplicates accents, case and punctuation",()=>{expect(aliasKey("Tatarská omáčka")).toBe("tatarskaomacka");expect(normalizeAliases(["Tatarka"," TATARKA ","Tatárka","tat-arka"])).toEqual(["Tatarka"]);});
 it("rejects malformed entries",()=>{expect(()=>normalizeAliases(["<script>"])).toThrow();expect(()=>normalizeAliases(["a"])).toThrow();expect(()=>normalizeAliases(Array(21).fill("tatarka"))).toThrow();expect(validAliasSlug("../secret")).toBe(false);});
 it("validates untrusted AI output",()=>{expect(parseGeneratedAliases({response:'{"aliases":["Tatarka"]}'})).toEqual(["Tatarka"]);expect(()=>parseGeneratedAliases({response:'{"aliases":[{"price":10}]}'})).toThrow();});
});
