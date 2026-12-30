import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { documentInput, assistanceInput } from './documents';
export const listDocuments = createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).inputValidator(z.object({kind:z.string().optional(),q:z.string().max(200).default(''),favorite:z.boolean().default(false),page:z.number().int().min(1).max(100000).default(1)})).handler(async ({data,context})=>{
 let query = context.supabase.from('documents').select('*',{count:'exact'}).eq('user_id',context.userId);
 if (data.kind==='meditation'||data.kind==='sermon') query=query.eq('kind',data.kind);
 if(data.favorite) query=query.eq('favorite',true);
 if(data.q) query=query.ilike('title',`%${data.q.replace(/[\\%_]/g,'\\$&')}%`);
 const start=(data.page-1)*12;
 const {data:rows,error,count}=await query.order('updated_at',{ascending:false}).order('id').range(start,start+11);
 if(error) throw new Error('Não foi possível carregar seus textos. Tente novamente.');
 return {rows:rows??[],count:count??0};
});
export const saveDocument = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(documentInput).handler(async ({data,context})=>{
 const values={kind:data.kind,title:data.title,reference:data.reference,content:data.content,favorite:data.favorite,updated_at:new Date().toISOString()};
 const query=data.id ? context.supabase.from('documents').update(values).eq('id',data.id).eq('user_id',context.userId) : context.supabase.from('documents').insert({...values,user_id:context.userId});
 const {data:row,error}=await query.select().single();
 if(error) throw new Error('Não foi possível salvar. Seu texto continua no editor.');
 return row;
});
export const deleteDocument = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({id:z.string().uuid()})).handler(async ({data,context})=>{
 const {data:rows,error}=await context.supabase.from('documents').delete().eq('id',data.id).eq('user_id',context.userId).select('id');
 if(error||!rows?.length) throw new Error('Não foi possível excluir este texto.');
 return {success:true};
});
export const assistDocument = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(assistanceInput).handler(async ({data})=>{
 const {createSuggestion}=await import('./documents-ai.server');
 return createSuggestion(data);
});
