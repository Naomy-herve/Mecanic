"use client";
import {useState} from "react";
import ProductImage from "@/components/product-image";
type GalleryImage={src:string;alt:string};
export default function ProductGallery({images,alt}:{images:GalleryImage[];alt:string}){
 const [active,setActive]=useState(0);
 if(!images.length)return <ProductImage className="product-image" src={null} alt={alt} style={{height:350,borderRadius:10}}/>;
 const selected=images[active]||images[0];
 return <div style={{minWidth:0}}>
  <ProductImage className="product-image" src={selected.src} alt={selected.alt||alt} style={{height:350,borderRadius:10}}/>
  {images.length>1&&<div aria-label="Photos de la pièce" style={{display:"flex",gap:9,flexWrap:"wrap",marginTop:12}}>
   {images.map((image,index)=><button key={image.src+index} type="button" onClick={()=>setActive(index)} aria-label={"Afficher la photo "+(index+1)} aria-pressed={active===index} style={{width:72,height:62,padding:3,border:active===index?"2px solid #c8202f":"1px solid #555",borderRadius:7,background:"#fff",cursor:"pointer"}}>
    <img src={image.src} alt="" style={{width:"100%",height:"100%",objectFit:"contain"}}/>
   </button>)}
  </div>}
  <p className="muted" style={{fontSize:12,marginTop:7}}>{images.length} photo{images.length>1?"s":""} · {active+1}/{images.length}</p>
 </div>;
}
