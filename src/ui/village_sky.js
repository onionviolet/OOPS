// A still view over the roofs toward the northern cliffs. Paint once per
// visible sky change. Nothing in the picture is a map or a click target.
export function paintVillageSky(canvas,{phase,weather}) {
    const night=phase==='Night', rain=weather==='Rain', snow=weather==='Snow';
    if(canvas.dataset.phase===phase && canvas.dataset.weather===weather)return;
    canvas.dataset.phase=phase;
    canvas.dataset.weather=weather;
    const style=getComputedStyle(canvas);
    const palette=name=>style.getPropertyValue('--sky-'+name).trim().split(/\s+/);
    const [high,low,haze,sun]=palette('light'),[cap,far,rock,shade,foot]=palette('hills');
    const [grass,field,leaf,pine,ink]=palette('field'),[wall,timber,tile,roof,beam,lamp]=palette('house');
    const ctx=canvas.getContext('2d');
    if(!ctx)return;
    const {width:w,height:h}=canvas;
    const rect=(color,x,y,width=1,height=1)=>{
        ctx.fillStyle=color;
        ctx.fillRect(x,y,width,height);
    };
    const sky=ctx.createLinearGradient(0,0,0,43);
    sky.addColorStop(0,high);sky.addColorStop(.7,low);sky.addColorStop(1,haze);
    rect(sky,0,0,w,h);
    if(!rain&&!snow) {
        if(night)for(let i=0;i<42;i++)rect(i%4?cap:sun,(i*43)%w,(i*i*7)%33);
        const [x,y]=night?[90,14]:phase==='Day'?[83,15]:phase==='Dawn'?[68,28]:[108,28];
        for(let i=-6;i<=6;i++) {
            const r=Math.round(Math.sqrt(40-i*i));
            rect(sun,x-r,y+i,r*2+1);
        }
    }
    for(const [x,y,len] of [[26,13,34],[58,18,19],[99,8,25],[126,15,52],[4,26,40]]) {
        rect(night?rock:low,x,y-1,len-9,2);
        rect(night?rock:low,x+6,y-3,8,2);
        rect(night?far:haze,x+3,y+1,len);
    }
    // Layered ridges, with broken slopes catching the light from the left.
    function ridge(points,light,dark,summit) {
        for(let i=1;i<points.length;i++) {
            const [a,b]=points[i-1],[c,d]=points[i];
            for(let x=a;x<c;x++){
                const y=Math.round(b+(d-b)*(x-a)/(c-a))+(x*13%7<2?1:0);
                rect(d<b?light:dark,x,y,1,h-y);
                if(summit&&y<22)rect(summit,x,y,1,1+((22-y)*(x%4+1)>>3));
            }
        }
    }
    ridge([[0,8],[35,28],[51,19],[73,35],[92,27],[104,33],[142,6],[158,18],[170,11],[w,25]],far,rock,cap);
    ridge([[0,20],[29,11],[65,38],[75,35],[100,43],[124,30],[131,33],[165,17],[177,25],[w,14]],shade,foot);
    ridge([[0,33],[37,39],[64,46],[118,47],[159,37],[w,33]],leaf,pine);
    function fir(x,y,n,color) {
        for(let i=0;i<n;i++) {
            const r=Math.floor(i/5)+(i%4===3?1:0);
            rect(color,x-r,y-n+i,2*r+1);
        }
    }
    for(let x=0;x<w;x+=3)fir(x,50-Math.floor((x-90)**2/670),4+x%7,pine);
    ridge([[0,47],[65,46],[114,51],[167,42],[w,44]],field,grass);
    for(let x=2;x<w;x+=4)rect(field,x,48+x%3,3);
    function house(x,y,n) {
        const top=y-n, lit=phase!=='Day'||rain||snow;
        rect(beam,x,top,n*3,n+1);
        rect(wall,x+1,top,n*2-1,n);
        rect(timber,x+n*2+1,top,n-2,n);
        rect(beam,x+n*2,top-n-1,3,n);
        rect(ink,x+n*2-1,top-n-2,5,2);
        for(let i=0;i<n;i++){
            const left=x+n+1-i;
            rect(roof,left,top-n+i,n+2*i);
            rect(snow?grass:tile,left,top-n+i,n);
            if(i%3===1)rect(roof,left+1,top-n+i,n-2);
        }
        rect(beam,x-1,top,3*n+2);
        rect(beam,x+n-1,top+2,3,n-2);
        for(const dx of [2,n+3,2*n+2])rect(lit?lamp:foot,x+dx,top+2,2,n>5?3:2);
    }
    for(const [x,y] of [[46,51],[65,49],[81,52],[102,50],[123,48],[144,46]])house(x,y,4);
    ridge([[0,49],[34,52],[116,56],[139,51],[w,47]],field,leaf);
    for(const [x,y,n] of [[57,57,6],[73,58,7],[131,56,6],[151,54,8]])house(x,y,n);
    for(let y=55;y<h;y++) {
        const bend=Math.round(108+8*Math.sin((y-55)/5)),half=1+Math.floor((y-55)/3);
        rect(timber,bend-half,y,half*2);
        rect(wall,bend-half,y,half+1);
        rect(grass,bend+half+1,y,2);
    }
    for(let i=0;i<55;i++)rect(i%2?grass:pine,i*37%w,58+i*7%18,1+i%4);
    for(const x of [41,49,66,77,144,168,175,188])fir(x,64,x%12+15,pine);
    house(132,68,10);house(37,70,9);
    for(let x=69;x<99;x+=6){rect(beam,x,64,2,6);rect(timber,x,65,6);rect(timber,x,68,6);}
    for(const x of [3,14,22,39,61,177,185,191])fir(x,77,19+x%26,ink);
    if(snow||rain)for(let i=0;i<108;i++){
        const x=i*71%w,y=i*43%h;
        rect(snow?haze:cap,x,y,1,snow?1:2);
    }
}
