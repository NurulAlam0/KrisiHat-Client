"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { protectedApiRequest, ApiRequestError } from "@/lib/api-client";
import { ImageUploadField } from "@/components/ui/image-upload-field";
import { AdminDashboardGuard, AdminDashboardShell } from "./admin-shell";
import { parseAdminCrop, parseList, type AdminCrop } from "./admin-contract";
import { useToast } from "@/components/ui/toast";
import { useTranslation } from "@/i18n/use-translation";

export function AdminCropsPage() {
  const { t }=useTranslation();
  const [items,setItems]=useState<AdminCrop[]>([]);
  const [load,setLoad]=useState<"loading"|"error"|"success">("loading");
  const [retry,setRetry]=useState(0);
  const [modal,setModal]=useState<"add"|"edit"|"delete"|null>(null);
  const [selected,setSelected]=useState<AdminCrop|null>(null);
  const [error,setError]=useState<string|null>(null);
  const [form,setForm]=useState({name:"",category:"Fruit",image:"",season:"",description:"",isActive:true});
  const { toast } = useToast();
  const reload=()=>setRetry(v=>v+1);
  useEffect(()=>{
    const c=new AbortController();
    protectedApiRequest<unknown>("crops?includeInactive=true&limit=100", {signal:c.signal})
      .then(v=>{setItems(parseList(v,parseAdminCrop).items);setLoad("success");})
      .catch(e=>{if(!(e instanceof DOMException&&e.name==="AbortError"))setLoad("error");});
    return()=>c.abort();
  },[retry]);
  const openEdit=(crop:AdminCrop)=>{setSelected(crop);setForm({name:crop.name,category:crop.category,image:crop.image,season:crop.season,description:crop.description,isActive:crop.isActive});setModal("edit");setError(null);}
  const submit=async(e:FormEvent)=>{
    e.preventDefault();setError(null);
    if(!form.image.trim()){setError("Upload a crop image before saving.");return;}
    try{
      if(modal==="add"){
        await protectedApiRequest("crops",{method:"POST",body:form});
        toast({variant:"success",title:"Crop created",description:"Your crop has been added."});
      }else if(modal==="edit"&&selected){
        await protectedApiRequest(`crops/${selected._id}`,{method:"PATCH",body:form});
        toast({variant:"success",title:"Crop updated",description:`${selected.name} was saved.`});
      }
      setModal(null);reload();
    }catch(cause){
      if(cause instanceof ApiRequestError){
        setError(cause.code==="CROP_IN_USE"?"This crop is in use. Deactivate it instead of deleting it.":cause.code==="DUPLICATE_RESOURCE"?"A crop with this name already exists.":cause.code==="IMAGE_POLICY_NOT_CONFIGURED"?"Image configuration is unavailable. No crop image or upload was created.":cause.message);
        toast({variant:"error",title:"Crop action failed",description:cause.message});
      }else setError("The crop action could not be completed.");
    }
  };
  const remove=async()=>{
    if(!selected)return;
    setError(null);
    try{await protectedApiRequest(`crops/${selected._id}`,{method:"DELETE"});setModal(null);reload();toast({variant:"success",title:"Crop deleted",description:`${selected.name} was removed.`});}
    catch(cause){setError(cause instanceof ApiRequestError?(cause.code==="CROP_IN_USE"?"This crop is referenced by batches. Deactivate it instead of deleting it.":cause.message):"Crop could not be deleted.");toast({variant:"error",title:"Delete failed",description:cause instanceof ApiRequestError?cause.message:"Please try again."});}
  };
  return <AdminDashboardGuard><AdminDashboardShell>
    <main id="main-content" className="mx-auto flex w-full max-w-[1160px] flex-1 flex-col gap-6 px-page-margin py-6 lg:px-10 lg:py-8">
      <div className="flex justify-end"><Button onClick={()=>{setSelected(null);setForm({name:"",category:"Fruit",image:"",season:"",description:"",isActive:true});setModal("add");setError(null);}}><Icon name="add_circle" className="h-[18px] w-[18px]"/>{t("admin.addNewCrop")}</Button></div>
      {load==="loading"?<div className="h-64 animate-pulse rounded-md bg-surface-container"/>:load==="error"?<div className="flex flex-col items-center gap-3 py-12"><h2>{t("admin.couldNotLoadCrops")}</h2><Button variant="outline" onClick={reload}><Icon name="refresh" className="h-[18px] w-[18px]"/>{t("operator.retry")}</Button></div>:
      <section className="overflow-hidden rounded-md border border-outline-variant bg-surface-container-lowest">
        {items.length===0?<div className="py-12 text-center">{t("admin.noCropsFound")}</div>:<div className="overflow-x-auto"><table className="w-full border-collapse text-left"><thead><tr className="border-b border-outline-variant bg-surface-container-low font-label text-label-sm uppercase text-on-surface-variant"><th className="px-5 py-3.5">{t("admin.crop")}</th><th className="px-4 py-3.5">{t("admin.category")}</th><th className="px-4 py-3.5">{t("admin.season")}</th><th className="px-4 py-3.5">{t("admin.status")}</th><th className="px-5 py-3.5 text-right">{t("admin.actions")}</th></tr></thead><tbody className="divide-y divide-outline-variant">{items.map(crop=><tr key={crop._id}><td className="px-5 py-3.5"><div className="flex items-center gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded border border-outline-variant bg-surface-container">{crop.image ? (/* eslint-disable-next-line @next/next/no-img-element */ <img src={crop.image} alt={crop.name} className="h-full w-full object-cover" />) : <Icon name="image" className="h-5 w-5 text-on-surface-variant" />}</span><div className="font-title text-title-md">{crop.name}</div></div></td><td className="px-4 py-3.5">{crop.category}</td><td className="px-4 py-3.5">{crop.season}</td><td className="px-4 py-3.5"><Badge variant="neutral">{crop.isActive?t("admin.active"):t("admin.inactive")}</Badge></td><td className="px-5 py-3.5"><div className="flex justify-end gap-2"><button type="button" onClick={()=>openEdit(crop)} className="text-primary"><Icon name="edit" className="h-4 w-4"/></button><button type="button" onClick={()=>{setSelected(crop);setModal("delete");setError(null);}} className="text-error"><Icon name="delete" className="h-4 w-4"/></button></div></td></tr>)}</tbody></table></div>}
      </section>}
    </main>
    {modal?<div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/40 p-4" onClick={e=>e.target===e.currentTarget&&setModal(null)}><div className="w-full max-w-lg rounded-md border border-outline-variant bg-surface-container-lowest p-6">
      {modal==="delete"?<><h2 className="font-headline text-headline-sm">{t("admin.deleteCrop")}</h2><p className="mt-3 font-body text-body-sm text-on-surface-variant">{t("admin.deleteCropHint")}</p>{error?<p role="alert" className="mt-3 text-error">{error}</p>:null}<div className="mt-5 flex justify-end gap-3"><Button variant="outline" onClick={()=>setModal(null)}>{t("common.cancel")}</Button><Button onClick={()=>void remove()} className="bg-error">{t("operator.myBatches.delete")}</Button></div></>:
      <form onSubmit={submit} className="flex flex-col gap-3"><h2 className="font-headline text-headline-sm">{modal==="add"?t("admin.addNewCrop"):t("admin.editCrop")}</h2>
      <ImageUploadField label={t("admin.image")} value={form.image} onChange={url=>setForm(v=>({...v,image:url}))} required={modal==="add"} hint={t("operator.addBatch.uploadTheHarvestPhoto")} className="mb-1" />
      {(["name","season","description"] as const).map(field=><label key={field} className="flex flex-col gap-1 font-label text-label-md">{field==="name"?t("admin.name"):field==="season"?t("admin.season"):t("admin.description")}{field==="description"?<textarea rows={4} value={form.description} onChange={e=>setForm(v=>({...v,description:e.target.value}))} className="rounded border border-outline-variant px-3 py-2"/>:<input required type="text" value={form[field]} onChange={e=>setForm(v=>({...v,[field]:e.target.value}))} className="h-10 rounded border border-outline-variant px-3"/>}</label>)}
      <label className="flex flex-col gap-1 font-label text-label-md">{t("admin.category")}<select value={form.category} onChange={e=>setForm(v=>({...v,category:e.target.value}))} className="h-10 rounded border border-outline-variant px-3">{["Fruit","Vegetable","Rice & Grain","Fish","Honey & Dairy","Spice"].map(v=><option key={v}>{v}</option>)}</select></label>
      <label className="flex items-center gap-2"><input type="checkbox" checked={form.isActive} onChange={e=>setForm(v=>({...v,isActive:e.target.checked}))}/> {t("admin.active")}</label>
      {error?<p role="alert" className="font-body text-body-sm text-error">{error}</p>:null}
      <div className="mt-2 flex justify-end gap-3"><Button type="button" variant="outline" onClick={()=>setModal(null)}>{t("common.cancel")}</Button><Button type="submit">{modal==="add"?t("admin.createCrop"):t("admin.saveChanges")}</Button></div></form>}
    </div></div>:null}
  </AdminDashboardShell></AdminDashboardGuard>;
}
