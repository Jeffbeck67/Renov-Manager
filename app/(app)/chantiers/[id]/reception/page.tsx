import {redirect} from 'next/navigation';export default async function Page({params}:{params:Promise<{id:string}>}){redirect('/gestion?tab=reception&project='+encodeURIComponent((await params).id));}
