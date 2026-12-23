"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { protectedApiRequest, ApiRequestError } from "@/lib/api-client";
import { BANGLADESH_DISTRICTS } from "@/lib/auth-validation";
import { AdminDashboardGuard, AdminDashboardShell } from "./admin-shell";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { useTranslation } from "@/i18n/use-translation";

interface AdminUser { _id:string;name:string;email:string;role:"user"|"operator"|"admin";district?:string;farmName?:string;isVerified:boolean;createdAt:string }

export function AdminUsersPage(){
const { t }=useTranslation();
const router=useRouter(); const sp=useSearchParams();
const [items,setItems]=useState<AdminUser[]>([]); const [pagination,setPagination]=useState({page:1,totalPages:0,total:0});
const [pending,setPending]=useState(0); const [load,setLoad]=useState<"loading"|"error"|"success">("loading"); const [retry,setRetry]=useState(0); const [confirm,setConfirm]=useState<AdminUser|null>(null);
const { toast } = useToast();
 const role=sp.get("role")??""; const verification=sp.get("verification")??""; const district=sp.get("district")??""; const sort=sp.get("sort")??"created-desc"; const page=Number(sp.get("page")??"1");
 const update=(changes:Record<string,string>)=>{const p=new URLSearchParams(sp.toString());Object.entries(changes).forEach(([k,v])=>v?p.set(k,v):p.delete(k));if(!("page" in changes))p.set("page","1");router.replace(`/dashboard/admin/users${p.size?"?"+p.toString():""}`);}
 useEffect(()=>{
  const c=new AbortController();
  const p=new URLSearchParams({page:String(page>=1?page:1),limit:"9",sort});if(role)p.set("role",role);if(verification)p.set("verification",verification);if(district)p.set("district",district);
  protectedApiRequest<unknown>(`admin/users?${p}`,{signal:c.signal}).then(v=>{
   const record=v as {success:boolean;data:{items:AdminUser[];pagination:{page:number;totalPages:number;total:number};summary:{pendingOperators:number}}};
   if(record.success!==true)throw new TypeError("Invalid users response");
   setItems(record.data.items);setPagination(record.data.pagination);setPending(record.data.summary?.pendingOperators??0);setLoad("success");
  }).catch(e=>{if(!(e instanceof DOMException&&e.name==="AbortError"))setLoad("error");});
  return()=>c.abort();
 },[district,page,retry,role,sort,verification,sp]);
const verify=async()=>{
  if(!confirm)return;
  try{await protectedApiRequest(`admin/users/${confirm._id}/verify`,{method:"PATCH",body:{isVerified:!confirm.isVerified}});setConfirm(null);setRetry(v=>v+1);toast({variant:"success",title:`Operator ${confirm.isVerified?"unverified":"verified"}`,description:`${confirm.name} verification status updated.`});}
  catch(e){toast({variant:"error",title:"Verification failed",description:e instanceof ApiRequestError?e.message:"Please try again."});}
};
 return <AdminDashboardGuard><AdminDashboardShell>
  <main id="main-content" className="mx-auto flex w-full max-w-[1160px] flex-1 flex-col gap-6 px-page-margin py-6 lg:px-10 lg:py-8">
   <section className="flex flex-wrap gap-3 rounded-md border border-outline-variant bg-surface-container-lowest p-4">
    <select value={role} onChange={e=>update({role:e.target.value})} className="h-10 rounded border border-outline-variant px-3"><option value="">​{t("admin.allRoles")}</option><option value="user">{t("admin.buyer")}</option><option value="operator">{t("admin.operator")}</option><option value="admin">{t("admin.admin")}</option></select>
    <select value={verification} onChange={e=>update({verification:e.target.value})} className="h-10 rounded border border-outline-variant px-3"><option value="">​{t("admin.allVerification")}</option><option value="pending">{t("status.pending")}</option><option value="verified">{t("operator.verified")}</option><option value="not-applicable">{t("admin.notApplicable")}</option></select>
    <select value={district} onChange={e=>update({district:e.target.value})} className="h-10 rounded border border-outline-variant px-3"><option value="">​{t("admin.allDistricts")}</option>{BANGLADESH_DISTRICTS.map(d=><option key={d}>{d}</option>)}</select>
    <select value={sort} onChange={e=>update({sort:e.target.value})} className="h-10 rounded border border-outline-variant px-3"><option value="created-desc">{t("operator.myBatches.newestFirst")}</option><option value="created-asc">{t("admin.oldestFirst")}</option><option value="name-asc">{t("admin.nameAZ")}</option></select>
   </section>
   {pending>0?<div className="rounded-md border border-tertiary/40 bg-tertiary-container/60 px-4 py-3 font-body text-body-sm">{pending} {t("admin.pendingVerificationAccounts")}</div>:null}
   {load==="loading"?<div className="h-64 animate-pulse rounded-md bg-surface-container"/>:load==="error"?<div className="flex flex-col items-center gap-3 py-12"><h2>{t("admin.couldNotLoadUsers")}</h2><Button variant="outline" onClick={()=>setRetry(v=>v+1)}><Icon name="refresh" className="h-[18px] w-[18px]"/>{t("operator.retry")}</Button></div>:
   <section className="overflow-hidden rounded-md border border-outline-variant bg-surface-container-lowest">{items.length===0?<div className="py-12 text-center">{t("admin.noUsersFound")}</div>:<div className="overflow-x-auto"><table className="w-full border-collapse text-left"><thead><tr className="border-b border-outline-variant bg-surface-container-low font-label text-label-sm uppercase text-on-surface-variant"><th className="px-5 py-3.5">{t("admin.user")}</th><th className="px-4 py-3.5">{t("admin.role")}</th><th className="px-4 py-3.5">{t("admin.district")}</th><th className="px-4 py-3.5">{t("admin.verification")}</th><th className="px-5 py-3.5 text-right">{t("admin.action")}</th></tr></thead><tbody className="divide-y divide-outline-variant">{items.map(user=><tr key={user._id}><td className="px-5 py-3.5"><div className="font-title text-title-md">{user.name}</div><div className="font-body text-body-sm text-on-surface-variant">{user.email}</div></td><td className="px-4 py-3.5">{user.role==="user"?t("admin.buyer"):user.role==="operator"?t("admin.operator"):t("admin.admin")}</td><td className="px-4 py-3.5">{user.district??"—"}</td><td className="px-4 py-3.5">{user.role==="operator"?<Badge variant="neutral">{user.isVerified?t("operator.verified"):t("status.pending")}</Badge>:<span className="text-on-surface-variant">{t("admin.notApplicable")}</span>}</td><td className="px-5 py-3.5 text-right">{user.role==="operator"?<button type="button" onClick={()=>{setConfirm(user);}} className="font-label text-label-md text-primary">{user.isVerified?t("admin.unverify"):t("admin.verify")}</button>:<span className="text-on-surface-variant">—</span>}</td></tr>)}</tbody></table></div>}</section>}
   {pagination.totalPages>1?<nav className="flex justify-between"><Button variant="outline" size="sm" disabled={pagination.page<=1} onClick={()=>update({page:String(pagination.page-1)})}>Previous</Button><span>Page {pagination.page} of {pagination.totalPages}</span><Button variant="outline" size="sm" disabled={pagination.page>=pagination.totalPages} onClick={()=>update({page:String(pagination.page+1)})}>Next</Button></nav>:null}
  </main>
  {confirm?<ConfirmDialog open={true} title={confirm.isVerified?"Unverify operator?":"Verify operator?"} description="This changes verification only. The account role remains Operator." confirmLabel={confirm.isVerified?"Unverify":"Verify"} cancelLabel="Cancel" onCancel={()=>{setConfirm(null);}} onConfirm={()=>void verify()} />:null}
 </AdminDashboardShell></AdminDashboardGuard>
}
