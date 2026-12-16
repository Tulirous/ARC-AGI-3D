// Fetch large public GLBs in bounded parts. On a slow connection one stalled
// part can be retried without restarting the entire download.
export async function readScene(request,signal,progress) {
  const block=1024*1024;
  let bytes,etag,received=0,reported=0;
  async function read(start) {
    const end=Math.min(start+block,bytes?.length ?? Infinity)-1;
    let furthest=start;
    for(let attempt=0;attempt<3;attempt++){
      if(signal.aborted)throw signal.reason;
      const controller=new AbortController();
      const cancel=()=>controller.abort();
      signal.addEventListener('abort',cancel,{once:true});
      let timer=setTimeout(cancel,30000);
      try{
        const response=await request({headers:{Range:'bytes='+start+'-'+end},signal:controller.signal});
        // Some static hosts ignore Range and serve the complete file instead.
        if(!start && response.status===200){
          clearTimeout(timer);
          return await response.arrayBuffer();
        }
        const range=/^bytes (\d+)-(\d+)\/(\d+)$/.exec(response.headers.get('Content-Range'));
        const total=Number(range?.[3]),last=Math.min(end,total-1);
        const tag=response.headers.get('ETag');
        if(response.status!==206 || !range || Number(range[1])!==start || Number(range[2])!==last ||
           !total || total>16*1024*1024 || (bytes && (bytes.length!==total || tag!==etag))) {
          cancel();
          throw Error('Invalid scene range');
        }
        if(!bytes){bytes=new Uint8Array(total);etag=tag;}
        // Time out an idle transfer, not one still making progress on a slow link.
        const reader=response.body.getReader();
        let offset=start;
        for(;;){
          clearTimeout(timer);
          timer=setTimeout(cancel,30000);
          const {value,done}=await reader.read();
          if(done)break;
          if(offset+value.length>last+1)throw Error('Oversized scene range');
          bytes.set(value,offset);
          offset+=value.length;
          // Count each byte only once, including when retrying a partial range.
          if(offset>furthest){
            received+=offset-furthest;
            furthest=offset;
            const percent=Math.floor(100*received/total);
            if(!signal.aborted && percent>reported){
              reported=percent;
              progress(percent);
            }
          }
        }
        if(offset!==last+1)throw Error('Incomplete scene range');
        return;
      }catch(error){
        cancel();
        if(signal.aborted || attempt===2)throw error;
      }finally{
        clearTimeout(timer);
        signal.removeEventListener('abort',cancel);
      }
    }
  }
  const whole=await read(0);
  if(whole)return whole;
  let next=block;
  async function worker(){
    while(next<bytes.length){
      const start=next;
      next+=block;
      await read(start);
    }
  }
  await Promise.all(Array.from({length:4},worker));
  return bytes.buffer;
}
