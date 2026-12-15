import {NextResponse} from "next/server";
import {z} from "zod";
import {getSession,requireAdmin} from "@/lib/auth";
import {query} from "@/lib/db";

export const dynamic="force-dynamic";
const workspaceSchema=z.enum(["storefront","admin"]);
const storefrontPaths=["/","/catalogue","/equipe","/compte","/compte/profil","/panier","/reference"] as const;
const storefrontDefaultTabs=[
  {id:"store-0",label:"Accueil",href:"/",icon:"home"},
  {id:"store-1",label:"Catalogue",href:"/catalogue",icon:"catalogue"},
  {id:"store-2",label:"Équipe",href:"/equipe",icon:"team"},
  {id:"store-3",label:"Mon compte",href:"/compte",icon:"account"},
];
const adminPaths=["/admin","/admin/produits","/admin/stocks","/admin/commandes","/admin/clients","/admin/vehicules","/admin/atelier","/admin/paiements","/admin/factures","/admin/demandes","/admin/rendez-vous","/admin/categories","/admin/fournisseurs","/admin/equivalences","/admin/references","/admin/equipe","/admin/depenses"] as const;
const tabSchema=z.object({
  id:z.string().min(1).max(80),
  label:z.string().trim().min(1).max(40),
  href:z.string().refine(value=>([...storefrontPaths,...adminPaths] as readonly string[]).includes(value),"Section non autorisée."),
  icon:z.string().max(12)
});
const payloadSchema=z.object({tabs:z.array(tabSchema).min(1).max(24)}).superRefine((data,ctx)=>{
  const ids=data.tabs.map(tab=>tab.id);
  if(new Set(ids).size!==ids.length)ctx.addIssue({code:"custom",message:"Identifiants d’onglets dupliqués."});
});

async function currentUser(workspace:"storefront"|"admin"){
  if(workspace==="admin"){
    const admin=await requireAdmin();
    return admin?{id:admin.id,email:admin.email,role:"admin" as const}:null;
  }
  const session=await getSession();
  if(!session)return null;
  const result=await query<{id:string;email:string;role:"customer"|"admin"}>(
    "SELECT id,email,role FROM users WHERE id=$1 AND lower(email)=lower($2) AND is_active=true LIMIT 1",
    [session.id,session.email]
  );
  return result.rows[0]||null;
}

export async function GET(request:Request){
  const url=new URL(request.url);
  const parsed=workspaceSchema.safeParse(url.searchParams.get("workspace")||"storefront");
  if(!parsed.success)return NextResponse.json({error:"Espace invalide."},{status:400});
  const workspace=parsed.data;
  const user=await currentUser(workspace);
  if(!user)return workspace==="admin"
    ?NextResponse.json({error:"Accès administrateur requis."},{status:403})
    :NextResponse.json({authenticated:false,tabs:null});
  try{
    const result=await query<{tabs:unknown}>(
      "SELECT tabs FROM user_navigation_tabs WHERE user_id=$1 AND workspace=$2 LIMIT 1",
      [user.id,workspace]
    );
    const storedTabs=result.rows[0]?.tabs??null;
    const hasLegacyAdviceTab=workspace==="storefront"&&Array.isArray(storedTabs)&&storedTabs.some((tab)=>{
      if(!tab||typeof tab!=="object")return false;
      const item=tab as {href?:unknown;label?:unknown};
      return item.href==="/conseils"||(typeof item.label==="string"&&item.label.trim().toLocaleLowerCase("fr")==="conseils");
    });
    const tabs=hasLegacyAdviceTab?storefrontDefaultTabs:storedTabs;
    return NextResponse.json({authenticated:true,tabs,resetLegacyTabs:hasLegacyAdviceTab});
  }catch{
    return NextResponse.json({error:"Préférences de navigation indisponibles."},{status:500});
  }
}

export async function PUT(request:Request){
  const url=new URL(request.url);
  const parsedWorkspace=workspaceSchema.safeParse(url.searchParams.get("workspace")||"storefront");
  if(!parsedWorkspace.success)return NextResponse.json({error:"Espace invalide."},{status:400});
  const workspace=parsedWorkspace.data;
  const user=await currentUser(workspace);
  if(!user)return NextResponse.json({error:"Connexion requise pour enregistrer ces préférences."},{status:401});
  try{
    const body=payloadSchema.parse(await request.json());
    const allowed=workspace==="admin"?adminPaths:storefrontPaths;
    if(body.tabs.some(tab=>!(allowed as readonly string[]).includes(tab.href))){
      return NextResponse.json({error:"Cet onglet n’est pas disponible dans cet espace."},{status:400});
    }
    await query(
      `INSERT INTO user_navigation_tabs(user_id,workspace,tabs,updated_at)
       VALUES($1,$2,$3::jsonb,now())
       ON CONFLICT(user_id,workspace)
       DO UPDATE SET tabs=EXCLUDED.tabs,updated_at=now()`,
      [user.id,workspace,JSON.stringify(body.tabs)]
    );
    return NextResponse.json({ok:true});
  }catch(error){
    if(error instanceof z.ZodError)return NextResponse.json({error:"Configuration des onglets invalide."},{status:400});
    return NextResponse.json({error:"Enregistrement des onglets impossible."},{status:500});
  }
}
