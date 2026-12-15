"use client";
import {useState} from "react";
export default function ProductImageField({defaultValue="",defaultImages=[]}:{defaultValue?:string;defaultImages?:string[]}){
 const initial=defaultImages.length?defaultImages.join("\n"):defaultValue;
 const[value,setValue]=useState(initial);
 const urls=value.split(/\r?\n/).map(item=>item.trim()).filter(Boolean);
 return <div className="field">
  <label htmlFor="product-image-urls">Photos réelles de la pièce (obligatoires · 1 à 10)</label>
  <textarea id="product-image-urls" name="imageUrls" value={value} onChange={e=>setValue(e.target.value)} placeholder={"https://…/photo-principale.jpg\nhttps://…/autre-angle.jpg"} required rows={4} aria-describedby="product-image-help"/>
  <input type="hidden" name="imageUrl" value={urls[0]||""}/>
  <small id="product-image-help" className="muted">Une URL d’image par ligne. La première photo devient l’image principale. Maximum 10 photos. Utilisez uniquement des photos réelles de la pièce.</small>
  <div style={{display:"flex",gap:10,flexWrap:"wrap",marginTop:12}}>
   {urls.map((url,index)=><div key={url+index} style={{width:118}}>
    <img src={url} alt={"Aperçu photo "+(index+1)} style={{width:118,height:92,objectFit:"contain",background:"#fff",border:"1px solid #ddd",borderRadius:8,padding:5}} onError={e=>{e.currentTarget.style.visibility="hidden";}}/>
    <small className="muted">{index===0?"Photo principale":"Photo "+(index+1)}</small>
   </div>)}
  </div>
 </div>;
}
