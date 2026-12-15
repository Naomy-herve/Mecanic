"use client";

import {useCallback,useEffect,useMemo,useState} from "react";
import {usePathname,useRouter} from "next/navigation";
import {
  DndContext,KeyboardSensor,PointerSensor,closestCenter,useSensor,useSensors,
  type DragEndEvent
} from "@dnd-kit/core";
import {
  SortableContext, arrayMove, horizontalListSortingStrategy,
  sortableKeyboardCoordinates,useSortable
} from "@dnd-kit/sortable";
import {CSS} from "@dnd-kit/utilities";
import {House,LayoutGrid,Lightbulb,Users,UserRound,User,ShoppingBag,BookOpen,Boxes,ClipboardList,Package,Car,CalendarDays,Wallet,FileText,Mail,Tags,Truck,ArrowLeftRight,Search,Settings,ChartNoAxesCombined,Plus,GripVertical,MoreHorizontal,ChevronDown} from "lucide-react";

const TAB_ICONS:Record<string,React.ComponentType<{size?:number;strokeWidth?:number}>>={home:House,catalogue:LayoutGrid,advice:Lightbulb,team:Users,account:UserRound,profile:User,cart:ShoppingBag,reference:BookOpen,dashboard:ChartNoAxesCombined,products:Package,stock:Boxes,orders:ClipboardList,customers:Users,vehicles:Car,workshop:Settings,payments:Wallet,invoices:FileText,requests:Mail,appointments:CalendarDays,categories:Tags,suppliers:Truck,equivalences:ArrowLeftRight,search:Search,expenses:Wallet};
function TabIcon({name,size=16}:{name:string;size?:number}){const Icon=TAB_ICONS[name]||LayoutGrid;return <Icon size={size} strokeWidth={1.9}/>;}


type Workspace="storefront"|"admin";
type Tab={id:string;label:string;href:string;icon:string};
type TabOption={label:string;href:string;icon:string};

const STOREFRONT_OPTIONS:TabOption[]=[
  {label:"Accueil",href:"/",icon:"home"},
  {label:"Catalogue",href:"/catalogue",icon:"catalogue"},
  {label:"Conseils",href:"/conseils",icon:"advice"},
  {label:"Équipe",href:"/equipe",icon:"team"},
  {label:"Mon compte",href:"/compte",icon:"account"},
  {label:"Mon profil",href:"/compte/profil",icon:"profile"},
  {label:"Panier",href:"/panier",icon:"cart"},
  {label:"Pages de référence",href:"/reference",icon:"reference"},
];
const ADMIN_OPTIONS:TabOption[]=[
  {label:"Tableau de bord",href:"/admin",icon:"home"},
  {label:"Produits",href:"/admin/produits",icon:"catalogue"},
  {label:"Stocks",href:"/admin/stocks",icon:"stock"},
  {label:"Commandes",href:"/admin/commandes",icon:"cart"},
  {label:"Clients",href:"/admin/clients",icon:"team"},
  {label:"Véhicules",href:"/admin/vehicules",icon:"vehicles"},
  {label:"Atelier",href:"/admin/atelier",icon:"workshop"},
  {label:"Paiements",href:"/admin/paiements",icon:"payments"},
  {label:"Factures",href:"/admin/factures",icon:"invoices"},
  {label:"Demandes",href:"/admin/demandes",icon:"requests"},
  {label:"Rendez-vous",href:"/admin/rendez-vous",icon:"appointments"},
  {label:"Catégories",href:"/admin/categories",icon:"categories"},
  {label:"Fournisseurs",href:"/admin/fournisseurs",icon:"suppliers"},
  {label:"Équivalences",href:"/admin/equivalences",icon:"equivalences"},
  {label:"Références",href:"/admin/references",icon:"search"},
  {label:"Équipe",href:"/admin/equipe",icon:"team"},
  {label:"Dépenses",href:"/admin/depenses",icon:"expenses"},
];
const DEFAULTS:Record<Workspace,Tab[]> = {
  storefront:STOREFRONT_OPTIONS.slice(0,5).map((x,i)=>({...x,id:"store-"+i})),
  admin:ADMIN_OPTIONS.slice(0,8).map((x,i)=>({...x,id:"admin-"+i})),
};
const storageKey=(workspace:Workspace)=>"kia-piece-tabs-v1-"+workspace;

function validTabs(value:unknown,workspace:Workspace):Tab[]{
  if(!Array.isArray(value))return DEFAULTS[workspace];
  const allowed=new Set((workspace==="admin"?ADMIN_OPTIONS:STOREFRONT_OPTIONS).map(x=>x.href));
  const tabs=value.filter((item):item is Tab=>!!item&&typeof item==="object"&&
    typeof item.id==="string"&&item.id.length<=80&&typeof item.label==="string"&&
    item.label.trim().length>0&&item.label.length<=40&&typeof item.href==="string"&&
    allowed.has(item.href)&&typeof item.icon==="string"&&item.icon.length<=12).slice(0,24);
  const ids=new Set<string>();
  const unique=tabs.filter(tab=>{if(ids.has(tab.id))return false;ids.add(tab.id);return true;});
  return unique.length?unique:DEFAULTS[workspace];
}

function SortableTab({tab,active,onOpen,onContext}:{
  tab:Tab;active:boolean;onOpen:()=>void;onContext:(event:React.MouseEvent)=>void;
}){
  const {attributes,listeners,setNodeRef,transform,transition,isDragging}=useSortable({id:tab.id});
  return <div ref={setNodeRef} className={"workspace-tab"+(active?" is-active":"")+(isDragging?" is-dragging":"")}
    style={{transform:CSS.Transform.toString(transform),transition}} onContextMenu={onContext}>
    <span className="workspace-tab__drag" {...attributes} {...listeners} aria-label={"Déplacer "+tab.label} title="Glisser pour déplacer"><GripVertical size={15}/></span>
    <button type="button" role="tab" aria-selected={active} className="workspace-tab__open" onClick={onOpen}>
      <span className="workspace-tab__icon" aria-hidden="true"><TabIcon name={tab.icon}/></span><span className="workspace-tab__label">{tab.label}</span>
    </button>
    <button type="button" className="workspace-tab__more" aria-label={"Options de "+tab.label} onClick={onContext}><MoreHorizontal size={17}/></button>
  </div>;
}

export function WorkspaceTabs(){
  const pathname=usePathname()||"/";
  const router=useRouter();
  const workspace:Workspace=pathname.startsWith("/admin")?"admin":"storefront";
  const options=workspace==="admin"?ADMIN_OPTIONS:STOREFRONT_OPTIONS;
  const [tabs,setTabs]=useState<Tab[]>(DEFAULTS.storefront);
  const [loaded,setLoaded]=useState(false);
  const [loadedWorkspace,setLoadedWorkspace]=useState<Workspace|null>(null);
  const [authenticated,setAuthenticated]=useState(false);
  const [addOpen,setAddOpen]=useState(false);
  const [overflowOpen,setOverflowOpen]=useState(false);
  const [context,setContext]=useState<{id:string;x:number;y:number}|null>(null);
  const sensors=useSensors(
    useSensor(PointerSensor,{activationConstraint:{distance:6}}),
    useSensor(KeyboardSensor,{coordinateGetter:sortableKeyboardCoordinates})
  );

  useEffect(()=>{
    let cancelled=false;
    setLoaded(false);
    setTabs(DEFAULTS[workspace]);
    fetch("/api/navigation/tabs?workspace="+workspace,{cache:"no-store"})
      .then(async response=>{
        if(!response.ok)throw new Error("Navigation unavailable");
        return response.json();
      })
      .then(data=>{
        if(cancelled)return;
        setAuthenticated(Boolean(data.authenticated));
        if(data.authenticated){
          setTabs(validTabs(data.tabs,workspace));
        }else{
          try{
            const saved=localStorage.getItem(storageKey(workspace));
            setTabs(saved?validTabs(JSON.parse(saved),workspace):DEFAULTS[workspace]);
          }catch{setTabs(DEFAULTS[workspace]);}
        }
        setLoadedWorkspace(workspace);
        setLoaded(true);
      })
      .catch(()=>{
        if(cancelled)return;
        setAuthenticated(false);
        try{
          const saved=localStorage.getItem(storageKey(workspace));
          setTabs(saved?validTabs(JSON.parse(saved),workspace):DEFAULTS[workspace]);
        }catch{setTabs(DEFAULTS[workspace]);}
        setLoadedWorkspace(workspace);
        setLoaded(true);
      });
    return()=>{cancelled=true;};
  },[workspace]);

  useEffect(()=>{
    if(!loaded||loadedWorkspace!==workspace)return;
    try{localStorage.setItem(storageKey(workspace),JSON.stringify(tabs));}catch{}
    if(!authenticated)return;
    const timer=window.setTimeout(()=>{
      fetch("/api/navigation/tabs?workspace="+workspace,{
        method:"PUT",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({tabs})
      }).catch(()=>{});
    },550);
    return()=>window.clearTimeout(timer);
  },[tabs,loaded,loadedWorkspace,authenticated,workspace]);

  useEffect(()=>{
    const close=()=>setContext(null);
    window.addEventListener("click",close);
    window.addEventListener("scroll",close,true);
    return()=>{window.removeEventListener("click",close);window.removeEventListener("scroll",close,true);};
  },[]);

  const activeHref=useMemo(()=>{
    const current=pathname.replace(/\/$/,"")||"/";
    return tabs.find(tab=>tab.href===current||tab.href==="/"&&["/en","/it"].includes(current))?.href;
  },[pathname,tabs]);

  const onDragEnd=useCallback((event:DragEndEvent)=>{
    const {active,over}=event;
    if(!over||active.id===over.id)return;
    setTabs(items=>{
      const oldIndex=items.findIndex(item=>item.id===active.id);
      const newIndex=items.findIndex(item=>item.id===over.id);
      return oldIndex<0||newIndex<0?items:arrayMove(items,oldIndex,newIndex);
    });
  },[]);

  const update=(id:string,patch:Partial<Tab>)=>setTabs(items=>items.map(item=>item.id===id?{...item,...patch}:item));
  const act=(action:"rename"|"duplicate"|"left"|"right"|"delete",id:string)=>{
    const index=tabs.findIndex(item=>item.id===id);
    if(index<0)return;
    const tab=tabs[index];
    if(action==="rename"){
      const value=window.prompt("Nouveau nom de l’onglet",tab.label);
      if(value?.trim())update(id,{label:value.trim().slice(0,40)});
    }else if(action==="duplicate"){
      setTabs(items=>[...items.slice(0,index+1),{...tab,id:crypto.randomUUID(),label:(tab.label+" (copie)").slice(0,40)},...items.slice(index+1)]);
    }else if(action==="delete"){
      if(tabs.length===1){window.alert("Conservez au moins un onglet dans votre menu.");return;}
      setTabs(items=>items.filter(item=>item.id!==id));
    }else{
      const next=index+(action==="left"?-1:1);
      if(next>=0&&next<tabs.length)setTabs(items=>arrayMove(items,index,next));
    }
    setContext(null);
  };

  const addTab=(option:TabOption)=>{
    setTabs(items=>items.length>=24?items:[...items,{...option,id:crypto.randomUUID()}]);
    setAddOpen(false);
  };

  if(!loaded)return <div className="workspace-tabs workspace-tabs--loading" aria-hidden="true"><span className="workspace-tabs__loading-line"/></div>;

  return <section className="workspace-tabs" aria-label={workspace==="admin"?"Navigation personnalisable de l’administration":"Navigation personnalisable de la boutique"}>
    <div className="workspace-tabs__inner">
      <div className="workspace-tabs__caption">{workspace==="admin"?"ESPACE ADMIN":"ESPACE KIA PIÈCE"}</div>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={tabs.map(tab=>tab.id)} strategy={horizontalListSortingStrategy}>
          <div className="workspace-tabs__list" role="tablist" aria-label="Onglets personnalisés">
            {tabs.map(tab=><SortableTab key={tab.id} tab={tab}
              active={activeHref===tab.href}
              onOpen={()=>router.push(tab.href)}
              onContext={event=>{event.preventDefault();event.stopPropagation();setContext({id:tab.id,x:Math.max(8,Math.min(event.clientX,window.innerWidth-230)),y:Math.max(8,Math.min(event.clientY,window.innerHeight-250))});}}
            />)}
          </div>
        </SortableContext>
      </DndContext>
      <div className="workspace-tabs__tools">
        <div className="workspace-tabs__tool-wrap">
          <button type="button" className="workspace-tabs__add" onClick={()=>{setAddOpen(value=>!value);setOverflowOpen(false);}} aria-expanded={addOpen} aria-label="Ajouter un onglet"><Plus size={19}/></button>
          {addOpen&&<div className="workspace-tabs__popup workspace-tabs__add-popup">
            <strong>Ajouter une section</strong>
            {options.map(option=><button type="button" key={option.href} onClick={()=>addTab(option)}><span>{option.icon}</span>{option.label}</button>)}
            {tabs.length>=24&&<small>Limite de 24 onglets atteinte.</small>}
          </div>}
        </div>
        <div className="workspace-tabs__tool-wrap">
          <button type="button" className="workspace-tabs__overflow" onClick={()=>{setOverflowOpen(value=>!value);setAddOpen(false);}} aria-expanded={overflowOpen} aria-label="Afficher tous les onglets"><MoreHorizontal size={18}/></button>
          {overflowOpen&&<div className="workspace-tabs__popup workspace-tabs__overflow-popup">
            <strong>Tous les onglets</strong>
            {tabs.map(tab=><button type="button" key={tab.id} onClick={()=>{router.push(tab.href);setOverflowOpen(false);}}><span>{tab.icon}</span>{tab.label}</button>)}
          </div>}
        </div>
      </div>
      {context&&<div className="workspace-tabs__context" style={{left:context.x,top:context.y}} role="menu" onClick={event=>event.stopPropagation()}>
        <strong>Gérer l’onglet</strong>
        <button role="menuitem" onClick={()=>act("rename",context.id)}>✎ Renommer</button>
        <button role="menuitem" onClick={()=>act("duplicate",context.id)}>▣ Dupliquer</button>
        <button role="menuitem" onClick={()=>act("left",context.id)}>← Déplacer à gauche</button>
        <button role="menuitem" onClick={()=>act("right",context.id)}>Déplacer à droite →</button>
        <button role="menuitem" className="is-danger" onClick={()=>act("delete",context.id)}>⌫ Supprimer</button>
      </div>}
      <span className="workspace-tabs__hint">Glisser ⠿ pour réorganiser · clic droit pour les options</span>
    </div>
  </section>;
}
