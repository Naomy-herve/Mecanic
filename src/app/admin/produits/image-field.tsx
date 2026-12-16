"use client";
import { useRef, useState } from "react";

export default function ProductImageField({defaultValue="",defaultImages=[]}:{defaultValue?:string;defaultImages?:string[]}) {
  const initial = defaultImages.length ? defaultImages.join("\n") : defaultValue;
  const [value,setValue] = useState(initial);
  const [previews,setPreviews] = useState<Record<string,string>>({});
  const [uploading,setUploading] = useState(false);
  const [error,setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const urls = value.split(/\r?\n/).map(item=>item.trim()).filter(Boolean);

  async function uploadFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;
    setError("");
    if (urls.length + files.length > 10) {
      setError("Maximum 10 photos par pièce. Retirez une photo avant d'en ajouter.");
      event.target.value = "";
      return;
    }
    setUploading(true);
    try {
      const added: string[] = [];
      const previewMap: Record<string,string> = {};
      for (const file of files) {
        const form = new FormData();
        form.append("file",file);
        const response = await fetch("/api/admin/media",{method:"POST",body:form});
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Téléversement impossible.");
        added.push(data.imageUrl as string);
        previewMap[data.imageUrl as string] = data.previewUrl as string;
        // Persist each successful upload immediately so a later failure cannot
        // leave already-uploaded draft images disconnected from the form.
        setValue(current => [...current.split(/\r?\n/).map(x=>x.trim()).filter(Boolean),data.imageUrl as string].join("\n"));
        setPreviews(current => ({...current,[data.imageUrl as string]:data.previewUrl as string}));
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Téléversement impossible.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return <div className="field">
    <label htmlFor="product-image-urls">Photos réelles de la pièce (obligatoires · 1 à 10)</label>
    <textarea id="product-image-urls" name="imageUrls" value={value} onChange={e=>setValue(e.target.value)} placeholder={"https://…/photo-principale.jpg\nhttps://…/autre-angle.jpg"} required rows={4} aria-describedby="product-image-help"/>
    <input type="hidden" name="imageUrl" value={urls[0]||""}/>
    <div style={{display:"flex",gap:12,alignItems:"center",flexWrap:"wrap",marginTop:10}}>
      <label className="btn btn-outline" htmlFor="product-photo-files" style={{cursor:uploading?"wait":"pointer"}}>{uploading?"Téléversement…":"Téléverser des photos"}</label>
      <input ref={inputRef} id="product-photo-files" type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={uploading||urls.length>=10} onChange={uploadFiles} style={{display:"none"}}/>
      <small className="muted">JPEG, PNG ou WebP · 4 Mo maximum par photo</small>
    </div>
    {error && <p className="notice error" role="alert">{error}</p>}
    <small id="product-image-help" className="muted">Vous pouvez téléverser vos fichiers ou coller des URL d'images. Les photos téléversées restent privées pendant la prévisualisation et ne deviennent publiques qu'après l'enregistrement de la pièce. La première photo est principale.</small>
    <div style={{display:"flex",gap:10,flexWrap:"wrap",marginTop:12}}>
      {urls.map((url,index)=><div key={url+index} style={{width:118}}>
        <img src={previews[url]||url} alt={"Aperçu photo "+(index+1)} style={{width:118,height:92,objectFit:"contain",background:"#fff",border:"1px solid #ddd",borderRadius:8,padding:5}} onError={e=>{e.currentTarget.style.visibility="hidden";}}/>
        <small className="muted">{index===0?"Photo principale":"Photo "+(index+1)}</small>
        <button type="button" className="btn btn-outline" style={{marginTop:4,padding:"3px 7px",fontSize:11}} onClick={()=>setValue(current=>current.split(/\r?\n/).filter((_,i)=>i!==index).join("\n"))}>Retirer</button>
      </div>)}
    </div>
  </div>;
}
