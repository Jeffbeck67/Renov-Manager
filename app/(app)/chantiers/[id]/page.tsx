import {redirect} from 'next/navigation';export default async function Page({params}:{params:Promise<{id:string}>}){redirect('/?view=projects&project='+encodeURIComponent((await params).id));}
