// Bounded DOM/EventTarget harness for the real shared helper; no external packages.
// Simulates Basecoat's trigger/aria toggle contract, not browser layout or its library internals.
import assert from "node:assert/strict";
import { searchSelect as currentSearchSelect } from "../js/components/search-select.js";
import { validate } from "../js/lib/form.js";
import { readFileSync } from "node:fs";
import { html } from "../js/lib/dom.js";
import { selectTrigger } from "../js/components/select-trigger.js";
import { observePopoverViewport } from "../js/components/popover-viewport.js";

let searchSelect=currentSearchSelect;
// Optional red replay of the reviewed pre-fix behaviors. This evaluates an isolated
// helper copy in memory; it never changes the production module or filesystem.
if(process.argv.includes("--reviewed-baseline")){
  let source=readFileSync(new URL("../js/components/search-select.js",import.meta.url),"utf8");
  source=source.replace(/^import .+;\r?\n/gm,"").replace("export function searchSelect","function searchSelect")
    .replace(/<div class="field">(<input class="input mb-2"[^>]*>)<\/div>/,"$1")
    .replace("search.disabled = select.disabled;","").replace("if (select.disabled) close(false);","")
    .replace('trigger.addEventListener("keydown", onTriggerKey);',"")
    .replace(/active = active < 0 \?[^;]+;/,'active = (active + (e.key === "ArrowDown" ? 1 : -1) + options.length) % options.length;')
    .replace("select.hidden = originalHidden;","select.hidden = false;");
  searchSelect=Function("html","selectTrigger","observePopoverViewport",`${source};return searchSelect;`)(html,selectTrigger,observePopoverViewport);
  console.log("REPLAY: reviewed pre-fix behaviors in isolated memory (expected failures)");
}

const observers = new Set();
function changed(node, type, attributeName) {
  for (const observer of observers) {
    if (!observer.target || !(node === observer.target || observer.options.subtree && observer.target.contains(node))) continue;
    if (type === "attributes" && (!observer.options.attributes || observer.options.attributeFilter && !observer.options.attributeFilter.includes(attributeName))) continue;
    if (type === "childList" && !observer.options.childList) continue;
    observer.records.push({ target:node,type,attributeName });
    if (observer.queued) continue;
    observer.queued=true;queueMicrotask(()=>{observer.queued=false;if(!observer.target)return;const records=observer.records.splice(0);if(records.length)observer.callback(records);});
  }
}
class Observer {
  constructor(callback){this.callback=callback;this.records=[];observers.add(this);}
  observe(target,options){this.target=target;this.options=options;}
  disconnect(){this.target=null;this.records=[];observers.delete(this);}
}
const decode = value => String(value).replace(/&(?:amp|lt|gt|quot|#39);/g, entity=>({"&amp;":"&","&lt;":"<","&gt;":">","&quot;":'"',"&#39;":"'"}[entity]));
class Element extends EventTarget {
  constructor(tag="div"){super();this.tagName=tag.toUpperCase();this.attributes=new Map();this.dataset={};this.children=[];this.parentElement=null;this._text="";this._value="";this._validity="";this.tabIndex=0;this._selected=false;}
  get className(){return this.getAttribute("class")??"";}
  set className(value){this.setAttribute("class",value);}
  get classList(){const node=this;return{contains:name=>node.className.split(/\s+/).includes(name),toggle(name,on){const tokens=new Set(node.className.split(/\s+/).filter(Boolean));const add=on??!tokens.has(name);if(add)tokens.add(name);else tokens.delete(name);node.className=[...tokens].join(" ");return add;}};}
  get id(){return this.getAttribute("id")??"";}set id(value){this.setAttribute("id",value);}
  get hidden(){return this.hasAttribute("hidden");}set hidden(value){value?this.setAttribute("hidden",""):this.removeAttribute("hidden");}
  get disabled(){return this.hasAttribute("disabled");}set disabled(value){value?this.setAttribute("disabled",""):this.removeAttribute("disabled");}
  get required(){return this.hasAttribute("required");}set required(value){value?this.setAttribute("required",""):this.removeAttribute("required");}
  get multiple(){return this.hasAttribute("multiple");}set multiple(value){value?this.setAttribute("multiple",""):this.removeAttribute("multiple");}
  get selected(){return this._selected;}set selected(value){this._selected=Boolean(value);}
  get label(){return this.getAttribute("label")??this.textContent;}
  get options(){return this.children.filter(child=>child.tagName==="OPTION");}
  get selectedOptions(){return this.options.filter(option=>option.selected);}
  get value(){return this.tagName==="SELECT"?this.selectedOptions[0]?.value??"":this.tagName==="OPTION"?this.getAttribute("value")??this.textContent:this._value;}
  set value(value){if(this.tagName==="SELECT")this.options.forEach(option=>option.selected=option.value===String(value));else if(this.tagName==="OPTION")this.setAttribute("value",String(value));else this._value=String(value);}
  get validity(){const valueMissing=this.required&&!this.disabled&&!this.value;return{valid:this.disabled||!valueMissing&&!this._validity,valueMissing,customError:Boolean(this._validity)};}
  get validationMessage(){return this._validity||"Required";}
  setCustomValidity(value){this._validity=value;}
  get textContent(){return this._text+this.children.map(child=>child.textContent).join("");}
  set textContent(value){this.children.forEach(child=>child.parentElement=null);this.children=[];this._text=String(value);changed(this,"childList");}
  set innerHTML(value){this.children.forEach(child=>child.parentElement=null);this.children=[];this._text="";parse(String(value),this);changed(this,"childList");}
  get innerHTML(){return this.textContent;}
  get nextElementSibling(){const children=this.parentElement?.children??[];return children[children.indexOf(this)+1]??null;}
  getAttribute(name){return this.attributes.get(name)??null;}
  hasAttribute(name){return this.attributes.has(name);}
  setAttribute(name,value){const text=String(value);if(this.attributes.get(name)===text)return;this.attributes.set(name,text);if(name.startsWith("data-"))this.dataset[name.slice(5).replace(/-([a-z])/g,(_,char)=>char.toUpperCase())]=text;changed(this,"attributes",name);}
  removeAttribute(name){if(!this.attributes.delete(name))return;if(name.startsWith("data-"))delete this.dataset[name.slice(5).replace(/-([a-z])/g,(_,char)=>char.toUpperCase())];changed(this,"attributes",name);}
  toggleAttribute(name,on=!this.hasAttribute(name)){on?this.setAttribute(name,""):this.removeAttribute(name);}
  append(...children){for(const child of children){child.parentElement=this;this.children.push(child);}changed(this,"childList");}
  after(node){const parent=this.parentElement;assert(parent,"Fixture select must be attached");node.parentElement=parent;parent.children.splice(parent.children.indexOf(this)+1,0,node);changed(parent,"childList");}
  remove(){if(!this.parentElement)return;const parent=this.parentElement;parent.children.splice(parent.children.indexOf(this),1);this.parentElement=null;changed(parent,"childList");}
  contains(node){return node===this||this.children.some(child=>child.contains(node));}
  matches(selector){
    if(selector.includes(","))return selector.split(",").some(part=>this.matches(part.trim()));
    if(selector.endsWith(":not(:disabled)"))return !this.disabled&&this.matches(selector.slice(0,-":not(:disabled)".length));
    if(selector.startsWith("."))return this.classList.contains(selector.slice(1));
    const attr=selector.match(/^\[([^=\]]+)(?:=["']?([^\]"']+)["']?)?\]$/);if(attr)return attr[2]===undefined?this.hasAttribute(attr[1]):this.getAttribute(attr[1])===attr[2];
    return this.tagName===selector.toUpperCase();
  }
  querySelectorAll(selector){return this.children.flatMap(child=>[...(child.matches(selector)?[child]:[]),...child.querySelectorAll(selector)]);}
  querySelector(selector){return this.querySelectorAll(selector)[0]??null;}
  closest(selector){return this.matches(selector)?this:this.parentElement?.closest(selector)??null;}
  focus(){document.activeElement=this;}
  scrollIntoView(){this.scrolled=true;}
  dispatchEvent(event){if(!Object.hasOwn(event,"target"))Object.defineProperty(event,"target",{value:this,configurable:true});const allowed=super.dispatchEvent(event);if(event.bubbles&&!event.cancelBubble)this.parentElement?.dispatchEvent(event);return allowed;}
  click(){if(!this.disabled)this.dispatchEvent(new Event("click",{bubbles:true,cancelable:true}));}
}
function parse(markup,parent){
  const stack=[parent],token=/<\/?[a-zA-Z][^>]*>|[^<]+/g;
  for(const match of markup.matchAll(token)){const text=match[0];if(!text.startsWith("<")){stack.at(-1)._text+=decode(text);continue;}if(text.startsWith("</")){stack.pop();continue;}const tag=text.match(/^<([\w-]+)/)[1];const node=new Element(tag);const attributes=text.slice(tag.length+1,text.length-1).replace(/\/$/,"");for(const attr of attributes.matchAll(/([^\s=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s]+)))?/g))node.setAttribute(attr[1],decode(attr[2]??attr[3]??attr[4]??""));if(node.hasAttribute("selected"))node.selected=true;stack.at(-1).append(node);if(!["input","img","br","hr","meta","link","path","circle","rect","line","polyline","polygon"].includes(tag)&&!text.endsWith("/>"))stack.push(node);}
}
globalThis.document={activeElement:null,createElement:tag=>new Element(tag)};
globalThis.MutationObserver=Observer;
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function key(target,value){const event=new Event("keydown",{bubbles:true,cancelable:true});Object.defineProperty(event,"key",{value});target.dispatchEvent(event);return event;}
function fixture({value="",disabled=false,hidden=false,tabIndex=2,required=false,picker={},multiple=false}={}){
  const form=new Element("form"),field=new Element("div");field.className="field";const label=new Element("label");label.textContent="Month";const select=new Element("select");select.setAttribute("aria-label","Month");select.dataset.required="Choose a month";select.tabIndex=tabIndex;select.hidden=hidden;select.disabled=disabled;select.required=required;
  select.multiple = multiple;
  for(const [id,text,locked]of [["","All Months"],["alpha","Alpha <safe>"],["beta","Beta",true],["gamma","Gamma"],["delta","Delta"]]){const option=new Element("option");option.value=id;option.textContent=text;option.disabled=Boolean(locked);select.append(option);}select.value=value;field.append(label,select);form.append(field);
  let changes=0;select.addEventListener("change",()=>changes++);
  const cleanup=searchSelect(select,{placeholder:"All Months",debounce:5,...picker});const root=select.nextElementSibling,trigger=root.querySelector('[role="combobox"]'),popup=root.querySelector("[data-popover]"),search=root.querySelector("input"),list=root.querySelector('[role="listbox"]'),clear=root.querySelector("[data-clear]");
  // Basecoat consumes these exact adjacent siblings; simulate its public aria contract.
  assert.equal(trigger.nextElementSibling,popup);trigger.addEventListener("click",()=>{const open=trigger.getAttribute("aria-expanded")!=="true";trigger.setAttribute("aria-expanded",String(open));popup.setAttribute("aria-hidden",String(!open));});
  return{form,field,select,root,trigger,popup,search,list,clear,cleanup,get changes(){return changes;}};
}
const failures=[];
async function check(name,run){const before=observers.size;try{await run();console.log(`PASS: ${name}`);}catch(error){failures.push({name,error});console.error(`FAIL: ${name}: ${error.message}`);}finally{for(const observer of [...observers])if(observers.size>before)observer.disconnect();}}
await check("Basecoat structure, prompt, escaped option labels and native selection",async()=>{
  const f=fixture();assert.equal(f.root.children[0],f.trigger);assert.equal(f.root.children[1],f.popup);assert.equal(f.root.children.at(-1),f.clear);assert(f.select.hidden);assert.equal(f.select.tabIndex,-1);assert.equal(f.root.querySelector("[data-selection]").textContent,"All Months");assert(f.clear.hidden);assert.equal(f.list.querySelectorAll('[role="option"]').length,4);assert.equal(f.list.querySelector('[role="option"]').textContent,"Alpha <safe>");assert.equal(f.list.querySelectorAll("safe").length,0);
  f.trigger.click();await tick();assert.equal(document.activeElement,f.search);const gamma=f.list.querySelectorAll('[role="option"]').find(o=>o.dataset.value==="gamma");gamma.click();await tick();assert.equal(f.select.value,"gamma");assert.equal(f.changes,1);assert.equal(f.trigger.getAttribute("aria-expanded"),"false");assert.equal(f.root.querySelector("[data-selection]").textContent,"Gamma");assert(!f.clear.hidden);f.clear.click();assert.equal(f.select.value,"");assert.equal(f.changes,2);assert(f.clear.hidden);f.cleanup();
});
await check("Debounced search, no-results and disabled-option selection",async()=>{
  const f=fixture();f.search.value="Gam";f.search.dispatchEvent(new Event("input"));assert.equal(f.list.querySelectorAll('[role="option"]').length,4);await delay(12);assert.deepEqual(f.list.querySelectorAll('[role="option"]').map(o=>o.dataset.value),["gamma"]);f.search.value="missing";f.search.dispatchEvent(new Event("input"));await delay(12);assert.equal(f.list.querySelectorAll('[role="option"]').length,0);assert(f.list.textContent.includes("No results found"));f.search.value="";f.search.dispatchEvent(new Event("input"));await delay(12);f.list.querySelectorAll('[role="option"]').find(o=>o.dataset.value==="beta").click();assert.equal(f.select.value,"");assert.equal(f.changes,0);f.cleanup();
});
await check("A compact filter applies typed search immediately before keyboard selection", async () => {
  const f = fixture({ picker: { containerClass: "w-full lg:w-52 lg:shrink-0", triggerClass: "h-9", debounce: 0 } });
  assert(f.root.classList.contains("lg:shrink-0"));
  assert(f.trigger.classList.contains("h-9"));
  f.trigger.click();
  await tick();
  f.search.value = "Gam";
  f.search.dispatchEvent(new Event("input"));
  key(f.search, "Enter");
  assert.equal(f.select.value, "gamma");
  f.cleanup();
});
await check("Required select validation survives valid popup search",async()=>{
  const f=fixture({required:true});assert.equal(validate(f.form),false);assert.equal(f.field.getAttribute("data-invalid"),"");const alert=f.field.children.find(child=>child.getAttribute("role")==="alert");assert(alert);assert.equal(alert.textContent,"Choose a month");assert.equal(alert.hidden,false);f.cleanup();
});
await check("Keyboard ArrowUp chooses last enabled option, Enter selects and Escape closes",async()=>{
  const f=fixture();f.trigger.click();await tick();assert(key(f.search,"ArrowUp").defaultPrevented);assert.equal(f.search.getAttribute("aria-activedescendant"),f.list.querySelectorAll('[role="option"]').at(-1).id);key(f.search,"Enter");assert.equal(f.select.value,"delta");assert.equal(f.changes,1);f.trigger.click();await tick();assert(key(f.search,"Escape").defaultPrevented);assert.equal(f.trigger.getAttribute("aria-expanded"),"false");assert.equal(document.activeElement,f.trigger);f.cleanup();
});
await check("Trigger keyboard opens/focuses and navigation skips disabled options",async()=>{
  const f=fixture();assert(key(f.trigger,"ArrowDown").defaultPrevented);await tick();assert.equal(f.trigger.getAttribute("aria-expanded"),"true");assert.equal(document.activeElement,f.search);assert.equal(f.search.getAttribute("aria-activedescendant"),f.list.querySelectorAll('[role="option"]')[0].id);key(f.search,"ArrowDown");assert.equal(f.list.querySelectorAll('[role="option"]').find(o=>o.id===f.search.getAttribute("aria-activedescendant")).dataset.value,"gamma");f.cleanup();
});
await check("Disabled state closes open popup, disables search/options/clear and prevents events",async()=>{
  const f=fixture({value:"gamma"});f.trigger.click();await tick();f.select.disabled=true;await tick();assert(f.trigger.disabled&&f.search.disabled&&f.clear.disabled);assert.equal(f.trigger.getAttribute("aria-expanded"),"false");assert(f.list.querySelectorAll('[role="option"]').every(option=>option.disabled));f.clear.click();f.list.querySelectorAll('[role="option"]').at(-1).click();assert.equal(f.select.value,"gamma");assert.equal(f.changes,0);f.select.disabled=false;await tick();assert(!f.trigger.disabled&&!f.search.disabled);f.cleanup();
});
await check("Multiple options stay selected and the popup stays open while toggling them", async () => {
  const f = fixture({ multiple: true });
  f.trigger.click();
  await tick();
  const option = value => f.list.querySelectorAll('[role="option"]').find(row => row.dataset.value === value);
  option("alpha").click();
  option("gamma").click();
  assert.deepEqual(f.select.selectedOptions.filter(row => row.value).map(row => row.value), ["alpha", "gamma"]);
  assert.equal(f.trigger.getAttribute("aria-expanded"), "true");
  assert.equal(document.activeElement, f.search);
  option("alpha").click();
  assert.deepEqual(f.select.selectedOptions.filter(row => row.value).map(row => row.value), ["gamma"]);
  f.clear.click();
  assert.equal(f.select.selectedOptions.length, 0);
  f.cleanup();
});
await check("External native changes/options update label, and cleanup restores native state and cancels work",async()=>{
  const f=fixture({hidden:true,tabIndex:7});f.select.value="gamma";f.select.dispatchEvent(new Event("change"));assert.equal(f.root.querySelector("[data-selection]").textContent,"Gamma");const extra=new Element("option");extra.value="extra";extra.textContent="Extra";f.select.append(extra);await tick();assert.equal(f.list.querySelectorAll('[role="option"]').length,5);f.search.value="Alpha";f.search.dispatchEvent(new Event("input"));const listText=f.list.textContent,changes=f.changes;f.cleanup();assert.equal(f.select.hidden,true);assert.equal(f.select.tabIndex,7);assert.equal(f.root.parentElement,null);await delay(12);assert.equal(f.list.textContent,listText);f.clear.click();f.list.querySelectorAll('[role="option"]').at(-1).click();key(f.trigger,"ArrowDown");assert.equal(f.changes,changes);assert.equal([...observers].filter(o=>o.target===f.select||o.target===f.trigger).length,0);
});
if(failures.length){for(const failure of failures)console.error(failure.error.stack);process.exitCode=1;}else console.log("PASS: real shared searchSelect DOM/event regressions; browser/library visual QA remains NOT RUN");
