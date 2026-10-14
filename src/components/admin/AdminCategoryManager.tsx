"use client";

import { useEffect, useState } from "react";
type Category = { id:string; label:string; parent_id:string|null; description:string; seo_title:string|null; seo_description:string|null; visible:boolean; sort_order:number };
export function AdminCategoryManager() {
  const [items,setItems]=useState<Category[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [message,setMessage]=useState("");
  const [selected,setSelected]=useState("");
  const [label,setLabel]=useState("");
  const [description,setDescription]=useState("");
  const [seoTitle,setSeoTitle]=useState("");
  const [seoDescription,setSeoDescription]=useState("");
  const [parent,setParent]=useState("");
  const [visible,setVisible]=useState(false);
  const [sortOrder,setSortOrder]=useState(0);
  const [newId,setNewId]=useState("");
  async function load() {
    setLoading(true); setError("");
    try {
      const response=await fetch("/api/admin/categories",{credentials:"same-origin",cache:"no-store"});
      const payload=await response.json();
      if(!response.ok) throw new Error(payload.error || "Kategorie nejsou dostupné.");
      setItems(payload.categories || []);
    } catch(e) {setError(e instanceof Error?e.message:"Kategorie nelze načíst.");}
    finally {setLoading(false);}
  }
  useEffect(()=>{void load();},[]);
  function choose(item:Category) {
    setSelected(item.id);setNewId("");setLabel(item.label);setDescription(item.description||"");
    setSeoTitle(item.seo_title||"");setSeoDescription(item.seo_description||"");
    setParent(item.parent_id||"");setVisible(item.visible);setSortOrder(item.sort_order);
    setMessage("");setError("");
  }
  async function save() {
    setError("");setMessage("");
    const creating=!selected;
    const body=creating?{id:newId,label,parent_id:parent||null}:{id:selected,label,description,seo_title:seoTitle||null,seo_description:seoDescription||null,parent_id:parent||null,visible,sort_order:sortOrder};
    try {
      const response=await fetch("/api/admin/categories",{method:creating?"POST":"PATCH",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
      const payload=await response.json();
      if(!response.ok) throw new Error(payload.error||"Uložení se nezdařilo.");
      setMessage(creating?"Kategorie je založená jako skrytá.":"Změny byly uloženy.");
      await load();
      if(creating) choose(payload.category);
    }catch(e){setError(e instanceof Error?e.message:"Uložení se nezdařilo.");}
  }
  async function archiveCategory() {
    if (!selected || !window.confirm("Skrýt tuto kategorii? Žádné produkty se nesmažou.")) return;
    setError(""); setMessage("");
    try {
      const response=await fetch("/api/admin/categories",{method:"DELETE",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:selected})});
      const payload=await response.json();
      if(!response.ok) throw new Error(payload.error||"Kategorii se nepodařilo skrýt.");
      setVisible(false);setMessage("Kategorie byla skryta. Produkty zůstávají zachované.");
      await load();
    } catch(e) {setError(e instanceof Error?e.message:"Kategorii se nepodařilo skrýt.");}
  }
  const base={padding:"9px 12px",border:"1px solid #cadbd3",borderRadius:8,width:"100%",background:"white"} as const;
  return <section style={{display:"grid",gap:18}}>
    <div><h2>Kategorie</h2><p>Vytváření a úpravy kategorií. Nové kategorie jsou nejprve skryté. Veřejné zařazování nabídek zatím využívá původní katalog.</p></div>
    {error&&<p role="alert" style={{color:"#a52b15"}}>{error}</p>}
    {message&&<p role="status" style={{color:"#08612b"}}>{message}</p>}
    <div style={{display:"grid",gridTemplateColumns:"minmax(210px,1fr) minmax(300px,2fr)",gap:22}}>
      <div>
        <button type="button" onClick={()=>{setSelected("");setNewId("");setLabel("");setParent("");setDescription("");setSeoTitle("");setSeoDescription("");setVisible(false);setSortOrder(items.length);setMessage("");}}>+ Nová kategorie</button>
        {loading?<p>Načítám kategorie…</p>:items.length===0?<p>Zatím nejsou založené žádné spravované kategorie. Původní katalog zůstává zachovaný.</p>:
          <ul style={{listStyle:"none",padding:0,display:"grid",gap:6}}>{items.map(item=><li key={item.id}><button type="button" onClick={()=>choose(item)} style={{...base,textAlign:"left",fontWeight:selected===item.id?700:400}}>{item.parent_id?"↳ ":""}{item.label} {item.visible?"":"(skryto)"}</button></li>)}</ul>}
      </div>
      <form onSubmit={e=>{e.preventDefault();void save();}} style={{display:"grid",gap:12,alignContent:"start"}}>
        <h3>{selected?"Upravit kategorii":"Založit kategorii"}</h3>
        {!selected&&<label>Identifikátor (malá písmena, čísla, podtržítka)<input required pattern="[a-z0-9_]{2,80}" value={newId} onChange={e=>setNewId(e.target.value)} style={base}/></label>}
        <label>Název<input required minLength={2} maxLength={120} value={label} onChange={e=>setLabel(e.target.value)} style={base}/></label>
        <label>Nadřazená kategorie<select value={parent} onChange={e=>setParent(e.target.value)} style={base}><option value="">Hlavní kategorie</option>{items.filter(c=>c.id!==selected).map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
        {selected&&<>
          <label>Popis<textarea value={description} maxLength={2000} onChange={e=>setDescription(e.target.value)} style={base}/></label>
          <label>SEO titulek<input value={seoTitle} maxLength={120} onChange={e=>setSeoTitle(e.target.value)} style={base}/></label>
          <label>SEO popis<textarea value={seoDescription} maxLength={350} onChange={e=>setSeoDescription(e.target.value)} style={base}/></label>
          <label>Pořadí<input type="number" min={-100000} max={100000} value={sortOrder} onChange={e=>setSortOrder(Number(e.target.value))} style={base}/></label>
          <label><input type="checkbox" checked={visible} onChange={e=>setVisible(e.target.checked)}/> Viditelná v katalogu spravovaných kategorií</label>
        </>}
        <button type="submit" disabled={loading} style={{padding:"12px 18px",borderRadius:9,background:"#13723d",color:"white"}}>{selected?"Uložit změny":"Vytvořit skrytou kategorii"}</button>
        {selected&&visible&&<button type="button" onClick={()=>void archiveCategory()} disabled={loading} style={{padding:"10px",border:"1px solid #cc9d80",borderRadius:8}}>Skrýt kategorii bez smazání produktů</button>}
      </form>
    </div>
  </section>;
}
