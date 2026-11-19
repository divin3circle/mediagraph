const EASE = "cubic-bezier(.22,1,.36,1)"

export const EASEL_CSS =
  ".ea-root{--bg:#f6f6f5;--ink:#141414;--mute:#6d6d6d;--soft:#bdbdbd;--card:#ffffff;--line:#e3e3e1;--foot:#efefee;--red:#8e1b2c;--blue:#2f5bff;--mint:#a6e8c1;--purple:#c43ef0;--lime:#e6fa6a;--orange:#f2541b;--brand:#189e52;" +
  "position:relative;width:100%;overflow:clip;background:var(--bg);color:var(--ink);font-family:var(--font-outfit),'Outfit',ui-sans-serif,system-ui,-apple-system,'Segoe UI',sans-serif;font-optical-sizing:auto;font-weight:400;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility;letter-spacing:-.01em;line-height:1.4;transition:background-color .4s ease,color .4s ease}" +
  ".dark .ea-root,.ea-root.ea-dark{--bg:#0f0f10;--ink:#f1f1ef;--mute:#9d9d9b;--soft:#4a4a4c;--card:#19191b;--line:#2b2b2d;--foot:#151517;--red:#ec6a7d}" +
  ".ea-root *,.ea-root *::before,.ea-root *::after{box-sizing:border-box}" +
  ".ea-root img{max-width:none}" +
  ".ea-root :where(img){display:block;user-select:none;-webkit-user-drag:none}" +
  ".ea-root :where(a){color:inherit;text-decoration:none}" +
  ".ea-root :where(button){font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer}" +
  ".ea-root :where(h1,h2,h3,h4,p,ul,figure){margin:0;padding:0}" +
  ".ea-root :where(ul){list-style:none}" +
  ".ea-wrap{width:100%;max-width:1440px;margin:0 auto;padding:0 clamp(20px,7.1vw,102px)}" +
  ".ea-dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--brand);box-shadow:inset 0 0 0 2px var(--brand),inset 0 0 0 3px var(--bg)}" +
  ".ea-h1{font-size:clamp(36px,5.6vw,80px);line-height:1.05;letter-spacing:-.04em;font-weight:600;text-align:center}" +
  ".ea-h2{font-size:clamp(32px,4.6vw,66px);line-height:1.06;letter-spacing:-.035em;font-weight:600}" +
  ".ea-h2.ea-big{font-size:clamp(34px,4.85vw,70px)}" +
  ".ea-h2.ea-mid{font-size:clamp(28px,3vw,44px)}" +
  ".ea-h3{font-size:clamp(26px,2.65vw,38px);line-height:1.1;letter-spacing:-.03em;font-weight:600}" +
  ".ea-h4{font-size:17px;line-height:1.25;letter-spacing:-.02em;font-weight:600}" +
  ".ea-center{text-align:center}" +
  ".ea-eyebrow{font-size:10.5px;letter-spacing:.28em;font-weight:600;text-transform:uppercase;margin-bottom:16px}" +
  ".ea-body{font-size:13.5px;line-height:1.7}" +
  ".ea-small{font-size:13px;line-height:1.6;color:var(--mute)}" +
  ".ea-red{color:var(--brand)}" +
  ".ea-grey{color:var(--mute)}" +
  ".ea-bluew{color:var(--brand)}" +
  ".ea-purplew{color:var(--purple)}" +
  ".ea-orangew{color:var(--orange)}" +
  ".ea-w{display:inline-block;opacity:0;filter:blur(8px);transform:translate3d(0,.25em,0);transition:opacity .7s " + EASE + ",filter .7s " + EASE + ",transform .7s " + EASE + ";transition-delay:calc(var(--i) * 70ms)}" +
  ".ea-in .ea-w{opacity:1;filter:blur(0);transform:none}" +
  ".ea-late{opacity:0;transform:translate3d(0,14px,0);transition:opacity .7s " + EASE + " .55s,transform .7s " + EASE + " .55s}" +
  ".ea-in .ea-late,.ea-in.ea-late{opacity:1;transform:none}" +
  ".ea-fade{opacity:0;transform:translate3d(0,14px,0);transition:opacity .8s " + EASE + " var(--d),transform .8s " + EASE + " var(--d)}" +
  ".ea-in .ea-fade{opacity:1;transform:none}" +
  ".ea-btns{display:flex;align-items:center;justify-content:center;gap:18px}" +
  ".ea-show .ea-btns{justify-content:flex-start}" +
  ".ea-btn{display:inline-flex;align-items:center;justify-content:center;height:42px;padding:0 24px;border-radius:999px;background:var(--ink);color:var(--bg);font-size:13px;font-weight:500;white-space:nowrap;transition:transform .35s " + EASE + ",box-shadow .35s " + EASE + "}" +
  ".ea-btn-w{background:#fff;color:#141414}" +
  ".ea-ghost,.ea-textlink{font-size:13px;font-weight:500;position:relative;display:inline-flex;align-items:center;justify-content:center}" +
  ".ea-ghost::after,.ea-textlink::after{content:'';position:absolute;left:0;right:0;bottom:-3px;height:1px;background:currentColor;transform:scaleX(0);transform-origin:100% 50%;transition:transform .45s " + EASE + "}" +
  ".ea-stage{position:relative}" +
  ".ea-pin{position:sticky;top:0;overflow-x:clip;overflow-y:visible;min-height:520px}" +
  ".ea-deck{position:absolute;inset:0;pointer-events:none}" +
  ".ea-card{position:absolute;left:0;top:0;border-radius:16px;overflow:hidden;background:var(--card);box-shadow:0 30px 50px -28px rgba(0,0,0,.45),0 2px 6px rgba(0,0,0,.08);will-change:transform;backface-visibility:hidden;opacity:0}" +
  ".ea-ready .ea-card{opacity:1}" +
  ".ea-card img{width:100%;height:100%;object-fit:cover}" +
  ".ea-c1{width:260px;height:282px}" +
  ".ea-c2{width:230px;height:230px;border-radius:14px}" +
  ".ea-hero{position:absolute;left:0;right:0;top:clamp(110px,19vh,170px);display:flex;flex-direction:column;align-items:center;z-index:2;will-change:transform;padding:0 16px}" +
  ".ea-hero-foot{position:absolute;top:calc(80vh - clamp(110px,19vh,170px));left:0;right:0;display:flex;flex-direction:column;align-items:center;gap:18px;text-align:center;padding:0 20px}" +
  ".ea-hero-foot p{font-size:13.5px;color:var(--ink)!important;max-width:460px;color:var(--mute)}" +
  ".ea-show{position:absolute;left:clamp(20px,7.1vw,102px);top:clamp(96px,13vh,112px);max-width:min(620px,92vw);z-index:2}" +
  ".ea-show .ea-btns{margin-top:clamp(22px,8vh,80px)}" +
  ".ea-wrapp{max-width:320px;margin-top:22px}" +
  ".ea-updown{position:absolute;right:clamp(20px,6.2vw,90px);top:48%;display:flex;flex-direction:column;gap:6px;color:var(--mute);z-index:2}" +
  ".ea-sec{position:relative}" +
  ".ea-gate{position:relative;padding:clamp(110px,15vh,150px) 0 0}" +
  ".ea-gate-head{position:relative;margin-bottom:28px}" +
  ".ea-banner{position:relative;height:clamp(300px,36vw,520px);border-radius:16px;overflow:hidden;background:#ee6a4b;opacity:0;transform:translate3d(0,40px,0);transition:opacity .9s " + EASE + ",transform .9s " + EASE + "}" +
  ".ea-banner.ea-in{opacity:1;transform:none}" +
  ".ea-banner img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:70% 30%;opacity:0;transform:scale(1.04);transition:opacity .8s ease,transform 1.4s " + EASE + "}" +
  ".ea-banner img.on{opacity:1;transform:none}" +
  ".ea-switch{position:absolute;left:24px;top:24px;display:flex;flex-direction:column;gap:6px}" +
  ".ea-switch i{width:34px;height:34px;border-radius:10px;background:#fff}" +
  ".ea-switch i+i{background:#141414}" +
  ".ea-more{position:absolute;right:22px;top:16px;color:#fff;opacity:.8}" +
  ".ea-watch{position:absolute;left:24px;bottom:22px;display:inline-flex;align-items:center;gap:6px;height:34px;padding:0 18px;border-radius:999px;background:#fff;color:#141414;font-size:12.5px;font-weight:600}" +
  ".ea-arrows{position:absolute;right:22px;bottom:20px;display:flex;gap:6px}" +
  ".ea-arrows button{width:36px;height:36px;border-radius:50%;background:#fff;color:#141414;display:grid;place-items:center;transition:transform .3s " + EASE + "}" +
  ".ea-trust{padding:clamp(80px,13vh,130px) 0 clamp(40px,7vh,70px)}" +
  ".ea-trust-head{display:flex;justify-content:space-between;align-items:flex-end;gap:20px}" +
  ".ea-trust-head .ea-small{margin-top:10px}" +
  ".ea-mini-arrows{display:flex;gap:12px;color:var(--mute)}" +
  ".ea-mini-arrows button:disabled{opacity:.3;cursor:default}" +
  ".ea-logos{margin-top:clamp(36px,6vh,60px);overflow:hidden;-webkit-mask-image:linear-gradient(90deg,transparent,#000 12%,#000 88%,transparent);mask-image:linear-gradient(90deg,transparent,#000 12%,#000 88%,transparent)}" +
  ".ea-logos-track{display:flex;width:max-content;animation:ea-marq 28s linear infinite}" +
  ".ea-logo-item{display:inline-flex;align-items:center;gap:8px;padding:0 clamp(28px,3.4vw,50px);font-size:clamp(17px,1.6vw,23px);font-weight:600;letter-spacing:-.02em;color:var(--mute);opacity:.7;white-space:nowrap}" +
  "@keyframes ea-marq{to{transform:translate3d(-50%,0,0)}}" +
  ".ea-whether{position:absolute;left:0;right:0;top:0;bottom:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:0 20px;z-index:1}" +
  ".ea-ink-text{font-size:clamp(26px,3.9vw,56px);line-height:1.2;letter-spacing:-.035em;font-weight:500;text-align:center;max-width:1240px;margin-top:16vh}" +
  ".ea-sw{opacity:.18;transition:opacity .15s linear}" +
  ".ea-mintw{color:var(--brand)}" +
  ".ea-chip{display:inline-block;vertical-align:-.12em;width:.85em;height:.85em;border-radius:.2em;overflow:hidden}" +
  ".ea-chip img{width:100%;height:100%;object-fit:cover}" +
  ".ea-iconrow{display:flex;gap:10px;margin-top:5vh;color:var(--ink)}" +
  ".ea-iconrow svg{width:22px;height:22px;padding:4px;border-radius:6px;background:var(--card)}" +
  ".ea-info{width:230px;height:280px;padding:22px 20px;display:flex;flex-direction:column;gap:6px;background:var(--card);color:var(--ink)}" +
  ".ea-info b{font-size:15px;line-height:1.15;font-weight:600;letter-spacing:-.02em}" +
  ".ea-info small{font-size:10px;color:var(--mute)}" +
  ".ea-info p{margin-top:auto;font-size:11.5px;line-height:1.5;color:var(--mute)}" +
  ".ea-info-dot{position:absolute;right:18px;top:18px;width:22px;height:22px;border-radius:50%;background:var(--brand);box-shadow:inset 0 0 0 6px var(--brand),inset 0 0 0 8px var(--card)}" +
  ".ea-folder{position:absolute;opacity:0;border-radius:16px;z-index:0;background:var(--card);box-shadow:0 30px 60px -40px rgba(0,0,0,.35)}" +
  ".ea-folder-tab{position:absolute;left:0;top:0;right:0;height:56px;display:flex;justify-content:space-between;align-items:center;padding:0 16px 0 22px;font-size:clamp(14px,1.35vw,19px);font-weight:500;color:var(--ink)}" +
  ".ea-folder-tab b{display:inline-flex;align-items:center;gap:6px;height:24px;padding:0 10px;border-radius:999px;background:var(--card);font-size:10px;font-weight:500}" +
  ".ea-folder-bar{position:absolute;left:0;right:0;top:58px;height:64px;background:#141414;color:#fff;border-radius:14px 14px 0 0;clip-path:polygon(0 0,62% 0,68% 42%,100% 42%,100% 100%,0 100%);padding:16px 22px;font-size:clamp(14px,1.35vw,19px);font-weight:500}" +
  ".ea-vision{position:absolute;left:clamp(20px,7.1vw,102px);top:clamp(140px,19vh,170px);max-width:min(560px,88vw);z-index:2}" +
  ".ea-eye{display:inline-grid;place-items:center;margin-bottom:12px}" +
  ".ea-wrapv{margin-top:12px;max-width:340px}" +
  ".ea-textlink{display:inline-block;margin-top:22px}" +
  ".ea-doodles{position:absolute;left:clamp(30px,6vw,90px);top:62%;width:min(420px,60vw);height:30%;z-index:1}" +
  ".ea-doodle{position:absolute;color:var(--ink);opacity:0;transform:scale(.3) rotate(-30deg);transition:opacity .5s " + EASE + ",transform .7s cubic-bezier(.34,1.56,.64,1);transition-delay:calc(var(--i) * 60ms)}" +
  ".ea-doodled .ea-doodle{opacity:1;transform:none}" +
  ".ea-doodle:nth-child(1){left:20%;top:0}.ea-doodle:nth-child(2){left:0;top:38%}.ea-doodle:nth-child(3){left:17%;top:36%}.ea-doodle:nth-child(4){left:36%;top:42%}.ea-doodle:nth-child(5){left:61%;top:40%}" +
  ".ea-doodle:nth-child(6){left:4%;top:76%}.ea-doodle:nth-child(7){left:22%;top:78%}.ea-doodle:nth-child(8){left:44%;top:80%}.ea-doodle:nth-child(9){left:66%;top:6%}" +
  ".ea-bands{position:relative;padding:clamp(60px,10vh,110px) 0;overflow:hidden}" +
  ".ea-band{display:flex;gap:clamp(14px,2.2vw,32px);width:max-content;will-change:transform}" +
  ".ea-av{width:clamp(56px,6.1vw,88px);height:clamp(56px,6.1vw,88px);border-radius:14px;overflow:hidden;flex:none;transform:translate3d(0,var(--y),0);box-shadow:0 10px 24px -14px rgba(0,0,0,.4)}" +
  ".ea-av img{width:100%;height:100%;object-fit:cover}" +
  ".ea-bands-mid{display:flex;flex-direction:column;align-items:center;gap:14px;padding:clamp(60px,9vh,100px) 20px}" +
  ".ea-bands-mid .ea-small{max-width:340px}" +
  ".ea-spark{color:var(--brand)}" +
  ".ea-story{padding:clamp(60px,9vh,100px) 0}" +
  ".ea-center-head{display:flex;flex-direction:column;align-items:center;margin-bottom:clamp(40px,8vh,90px)}" +
  ".ea-bento{display:grid;grid-template-columns:1fr 1fr;gap:16px;max-width:1116px;margin:0 auto}" +
  ".ea-col{display:flex;flex-direction:column;gap:16px}" +
  ".ea-col-r{padding-top:clamp(0px,6vw,85px)}" +
  ".ea-bcard{position:relative;border-radius:16px;background:var(--card);padding:22px;display:flex;flex-direction:column;gap:8px;opacity:0;transform:translate3d(0,50px,0);transition:opacity .9s " + EASE + ",transform .9s " + EASE + "}" +
  ".ea-bcard.ea-in{opacity:1;transform:none}" +
  ".ea-bcard .ea-chipbtn{align-self:flex-start;margin-top:6px;height:26px;padding:0 12px;border-radius:999px;border:1px solid var(--line);display:inline-flex;align-items:center;font-size:11px;font-weight:500}" +
  ".ea-label{display:inline-flex;align-items:center;gap:6px;font-size:11px;font-weight:600;color:var(--brand)}" +
  ".ea-b1 .ea-pile{position:relative;height:clamp(220px,22vw,300px);margin:6px 0 10px}" +
  ".ea-pile img{position:absolute;left:50%;top:50%;width:clamp(130px,13vw,190px);height:clamp(130px,13vw,190px);object-fit:cover;border-radius:12px;box-shadow:0 20px 34px -20px rgba(0,0,0,.5);transition:transform .7s " + EASE + "}" +
  ".ea-pile img:nth-child(1){transform:translate(-62%,-46%) rotate(-12deg)}" +
  ".ea-pile img:nth-child(2){transform:translate(-50%,-52%) rotate(-3deg)}" +
  ".ea-pile img:nth-child(3){transform:translate(-36%,-56%) rotate(8deg)}" +
  ".ea-photo{position:relative;height:clamp(180px,21vw,300px);margin:-22px -22px 10px;border-radius:16px;overflow:hidden}" +
  ".ea-photo img{width:100%;height:100%;object-fit:cover;transition:transform 1.2s " + EASE + "}" +
  ".ea-blueph{background:#1f2bd8}" +
  ".ea-phone-wrap{min-height:clamp(320px,33vw,470px);align-items:center;justify-content:center;background:transparent}" +
  ".ea-pen{position:absolute;right:16px;top:16px;width:28px;height:28px;border-radius:50%;background:var(--ink);color:var(--bg);display:grid;place-items:center}" +
  ".ea-phone{width:clamp(190px,19vw,270px);aspect-ratio:3/4;border-radius:22px;background:#141414;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;text-align:center;padding:20px;box-shadow:0 30px 60px -30px rgba(0,0,0,.6)}" +
  ".ea-phone b{font-size:clamp(15px,1.4vw,19px);font-weight:600;letter-spacing:-.02em}" +
  ".ea-phone em{font-style:normal;font-size:12px;color:rgba(255,255,255,.45)}" +
  ".ea-phone small{font-size:9px;color:rgba(255,255,255,.5);letter-spacing:.1em;text-transform:uppercase}" +
  ".ea-market{padding:clamp(60px,10vh,110px) 0}" +
  ".ea-market-grid{display:grid;grid-template-columns:minmax(0,.27fr) minmax(0,.73fr);gap:24px;align-items:start}" +
  ".ea-market-head{grid-column:1/-1}" +
  ".ea-wrapm{max-width:250px;margin-top:16px}" +
  ".ea-arc-arrows{margin-top:clamp(40px,17vh,150px)}" +
  ".ea-market-right{grid-column:2;margin-top:-50px;position:relative;opacity:0;transition:opacity .8s " + EASE + "}" +
  ".ea-market-right.ea-in{opacity:1}" +
  ".ea-market-head{display:grid;grid-template-columns:minmax(0,1fr);}" +
  ".ea-viewall{position:absolute;right:0;top:-78px;height:26px;padding:0 16px;border-radius:999px;background:var(--brand);color:#fff;font-size:11px;font-weight:600;display:inline-flex;align-items:center}" +
  ".ea-rail{overflow:hidden}" +
  ".ea-rail-track{display:flex;gap:16px;transform:translate3d(calc(var(--ci) * (-1 * (var(--cw) + 16px))),0,0);transition:transform .8s " + EASE + ";--cw:clamp(140px,15.3vw,220px)}" +
  ".ea-arc{flex:none;width:var(--cw)}" +
  ".ea-arc div{width:var(--cw);height:var(--cw);border-radius:12px;overflow:hidden;opacity:0;filter:blur(10px);transform:scale(.94);transition:opacity .8s " + EASE + ",filter .8s " + EASE + ",transform .8s " + EASE + ";transition-delay:calc(var(--i) * 90ms)}" +
  ".ea-in .ea-arc div{opacity:1;filter:blur(0);transform:none}" +
  ".ea-arc img{width:100%;height:100%;object-fit:cover;transition:transform .8s " + EASE + "}" +
  ".ea-arc figcaption{margin-top:10px;font-size:12.5px;font-weight:600;letter-spacing:-.01em}" +
  ".ea-progress{position:relative;height:2px;margin-top:22px;width:calc(var(--cw,clamp(140px,15.3vw,220px)))}" +
  ".ea-progress i{position:absolute;left:0;top:0;height:2px;width:clamp(140px,15.3vw,220px);background:var(--ink);transform:translate3d(calc(var(--ci) * 25%),0,0);transition:transform .8s " + EASE + "}" +
  ".ea-lead{position:absolute;left:50%;top:22%;width:min(640px,90vw);display:flex;flex-direction:column;align-items:center;gap:14px;z-index:3}" +
  ".ea-lead .ea-eyebrow{margin-bottom:0}" +
  ".ea-lead .ea-small{max-width:340px}" +
  ".ea-wall{position:absolute;left:0;top:0;border-radius:12px;overflow:hidden;opacity:0;will-change:transform}" +
  ".ea-wall img{width:100%;height:100%;object-fit:cover}" +
  ".ea-orange{position:absolute;overflow:hidden;background:#f26a1b;z-index:2;box-shadow:0 40px 70px -40px rgba(120,40,0,.6)}" +
  ".ea-orange>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 22%}" +
  ".ea-orange-ui{position:absolute;inset:0;opacity:0;transition:opacity .5s " + EASE + "}" +
  ".ea-card-on .ea-orange-ui{opacity:1}" +
  ".ea-like{position:absolute;right:12px;top:12px;display:inline-flex;align-items:center;gap:5px;height:24px;padding:0 12px;border-radius:999px;background:#fff;color:#141414;font-size:10.5px;font-weight:600}" +
  ".ea-like.on{color:#e8203a}" +
  ".ea-by{position:absolute;left:12px;bottom:12px;display:flex;align-items:center;gap:8px;color:#fff}" +
  ".ea-by img{width:28px;height:28px;border-radius:8px;object-fit:cover}" +
  ".ea-by b{display:block;font-size:12px;font-weight:600}" +
  ".ea-by small{display:block;font-size:10px;opacity:.75}" +
  ".ea-price{padding:clamp(70px,12vh,130px) 0 clamp(40px,7vh,70px)}" +
  ".ea-price-grid{display:grid;grid-template-columns:1fr 1fr;gap:40px;align-items:center}" +
  ".ea-plans{position:relative;height:clamp(220px,18vw,260px);opacity:0;transition:opacity .6s " + EASE + "}" +
  ".ea-plans.ea-in{opacity:1}" +
  ".ea-plan{position:absolute;top:10%;width:clamp(150px,13.5vw,195px);height:clamp(150px,13.5vw,195px);border-radius:14px;background:var(--card);padding:16px;display:flex;flex-direction:column;box-shadow:0 30px 40px -30px rgba(0,0,0,.35);transform:translate3d(0,60px,0) rotate(0deg);transition:transform 1s cubic-bezier(.34,1.3,.64,1);cursor:pointer}" +
  ".ea-plan small{font-size:11px;font-weight:500}" +
  ".ea-plan b{font-size:clamp(34px,3.6vw,52px);line-height:1;font-weight:600;letter-spacing:-.04em;margin-top:8px}" +
  ".ea-plan sup{font-size:.34em;vertical-align:.95em;margin:0 1px;letter-spacing:0}" +
  ".ea-plan b small{font-size:.3em;font-weight:500;letter-spacing:0;margin-left:2px}" +
  ".ea-plan em{margin-top:auto;font-style:normal;font-size:9.5px;color:var(--mute)}" +
  ".ea-p1{left:6%;z-index:1}" +
  ".ea-p2{left:34%;top:0;z-index:2;background:var(--brand);color:#fff;height:clamp(165px,14.5vw,210px)}" +
  ".ea-p2 em{color:rgba(255,255,255,.88)}" +
  ".ea-p3{left:62%;top:14%;z-index:1}" +
  ".ea-in .ea-p1{transform:rotate(-3deg)}.ea-in .ea-p2{transform:rotate(-1deg);transition-delay:.1s}.ea-in .ea-p3{transform:rotate(5deg);transition-delay:.2s}" +
  ".ea-pop-pill{position:absolute;right:12px;top:12px;height:20px;padding:0 9px;border-radius:999px;background:#fff;color:#141414;font-size:9.5px;font-weight:600;display:inline-flex;align-items:center;transform:rotate(8deg)}" +
  ".ea-lime-sec{padding:0 clamp(16px,8.75vw,126px) clamp(16px,2vh,24px)}" +
  ".ea-lime{position:relative;height:clamp(420px,58vh,500px);border-radius:16px;background:var(--lime);color:#141414;overflow:hidden}" +
  ".ea-water{position:absolute;left:-2%;top:6%;font-size:clamp(200px,30vw,440px);line-height:.8;font-weight:600;letter-spacing:-.06em;color:rgba(255,255,255,.18);pointer-events:none}" +
  ".ea-marquee{position:relative;padding-top:clamp(14px,2.4vh,22px);overflow:hidden}" +
  ".ea-mtrack{display:flex;width:max-content;will-change:transform}" +
  ".ea-mrun{display:inline-flex;align-items:flex-start;font-size:clamp(34px,4.45vw,64px);line-height:1.15;letter-spacing:-.04em;font-weight:500;white-space:nowrap}" +
  ".ea-mthumbs{position:relative;display:inline-flex;align-items:center;gap:6px;margin:.18em .3em 0;height:.82em}" +
  ".ea-mthumbs img,.ea-mthumbs i{width:.82em;height:.82em;border-radius:.14em;object-fit:cover;display:block}" +
  ".ea-mthumbs i{width:.42em;height:.42em;border-radius:50%}" +
  ".ea-mthumbs small{position:absolute;left:46%;top:100%;margin-top:4px;font-size:8px;line-height:1.2;letter-spacing:.06em;font-weight:600;white-space:normal;width:48px;text-align:center}" +
  ".ea-pilebox{position:absolute;left:0;right:0;bottom:0;top:34%;cursor:crosshair}" +
  ".ea-ball{position:absolute;left:0;top:0;width:72px;height:72px;border-radius:50%;background:#fff;color:#141414;display:grid;place-items:center;transform:translate3d(-100px,-200px,0);will-change:transform;box-shadow:0 6px 12px -8px rgba(0,0,0,.4)}" +
  ".ea-duo{padding:clamp(16px,2vh,24px) 0 clamp(100px,16vh,160px)}" +
  ".ea-duo-grid{display:grid;grid-template-columns:1fr 1fr;gap:clamp(12px,1.9vw,27px);padding:0 clamp(16px,8.75vw,126px)}" +
  ".ea-meet,.ea-arch{position:relative;height:clamp(460px,45vw,650px);border-radius:16px;overflow:hidden;opacity:0;transform:translate3d(0,50px,0);transition:opacity .9s " + EASE + ",transform .9s " + EASE + "}" +
  ".ea-meet.ea-in,.ea-arch.ea-in{opacity:1;transform:none}" +
  ".ea-meet{background:#d0105e;color:#fff}" +
  ".ea-arch{background:#fff;color:#141414}" +
  ".ea-meet>img,.ea-arch>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:transform 1.4s " + EASE + "}" +
  ".ea-arch>img{inset:-4% -6% auto auto;width:88%;height:78%;object-position:50% 40%}" +
  ".ea-meet::after{content:'';position:absolute;inset:45% 0 0;background:linear-gradient(180deg,rgba(208,16,94,0),rgba(208,16,94,.85) 70%);pointer-events:none}" +
  ".ea-meet>div,.ea-arch>div{position:absolute;z-index:1;left:26px;right:26px;bottom:26px;display:flex;flex-direction:column;gap:10px;align-items:flex-start}" +
  ".ea-meet h3 span{color:#ffd1e4}" +
  ".ea-meet .ea-small{color:rgba(255,255,255,.75);max-width:300px}" +
  ".ea-arch .ea-small{color:#5b5b5b;max-width:330px}" +
  ".ea-arch .ea-btn{background:#141414;color:#fff}" +
  ".ea-foot{background:var(--foot);padding:clamp(50px,7vh,70px) 0 clamp(30px,5vh,46px)}" +
  ".ea-foot-grid{display:grid;grid-template-columns:1.4fr .8fr .8fr .6fr;gap:32px;position:relative}" +
  ".ea-foot-grid .ea-small{max-width:280px;margin-top:12px}" +
  ".ea-foot .ea-h4{font-size:clamp(17px,1.45vw,21px);display:inline-flex;align-items:center;gap:10px}" +
  ".ea-mail{display:inline-block;margin-top:6px;font-size:12.5px;font-weight:500;border-bottom:1px solid var(--line)}" +
  ".ea-socials{display:flex;gap:8px;margin-top:22px}" +
  ".ea-socials a,.ea-socials button{width:28px;height:28px;border-radius:50%;border:1px solid var(--line);display:grid;place-items:center;color:var(--mute);transition:color .3s ease,border-color .3s ease}" +
  ".ea-foot ul{display:flex;flex-direction:column;gap:11px;font-size:12.5px}" +
  ".ea-foot li{display:flex;align-items:center;gap:6px}" +
  ".ea-new,.ea-soon{height:16px;padding:0 7px;border-radius:999px;font-size:9px;display:inline-flex;align-items:center;font-weight:600}" +
  ".ea-new{background:var(--brand);color:#fff}" +
  ".ea-soon{background:#e2f6ea;color:#11743b}" +
  ".ea-copy{position:absolute;right:clamp(20px,7.1vw,102px);bottom:0;font-size:10.5px;color:var(--mute)}" +
  "@media (hover:hover) and (pointer:fine){" +
  ".ea-ghost:hover::after,.ea-textlink:hover::after{transform:scaleX(1);transform-origin:0 50%}" +
  ".ea-arrows button:hover{transform:scale(1.1)}" +
  ".ea-btn:hover{transform:translate3d(0,-2px,0);box-shadow:0 12px 24px -12px rgba(0,0,0,.45)}" +
  ".ea-arc:hover img,.ea-photo:hover img,.ea-meet:hover>img,.ea-arch:hover>img{transform:scale(1.05)}" +
  ".ea-b1:hover .ea-pile img:nth-child(1){transform:translate(-80%,-44%) rotate(-18deg)}" +
  ".ea-b1:hover .ea-pile img:nth-child(3){transform:translate(-18%,-58%) rotate(14deg)}" +
  ".ea-plan:hover{transform:translate3d(0,-10px,0) rotate(0deg)!important;transition-duration:.45s;transition-delay:0s!important}" +
  ".ea-socials a:hover,.ea-socials button:hover{color:var(--ink);border-color:var(--ink)}" +
  ".ea-av:hover{transform:translate3d(0,calc(var(--y) - 6px),0) scale(1.08);transition:transform .35s " + EASE + "}" +
  "}" +
  "@media (max-width:1023px){.ea-market-grid{grid-template-columns:1fr}.ea-market-right{grid-column:1;margin-top:0}.ea-viewall{position:static;margin-bottom:16px}.ea-price-grid{grid-template-columns:1fr}.ea-foot-grid{grid-template-columns:1fr 1fr}.ea-copy{position:static;grid-column:1/-1}}" +
  "@media (max-width:767px){" +
  ".ea-show{top:84px}.ea-show .ea-btns{margin-top:18px}.ea-wrapp{margin-top:14px}" +
  ".ea-updown{display:none}" +
  ".ea-vision{top:96px}.ea-doodles{display:none}" +
  ".ea-folder-tab{font-size:12px}.ea-folder-bar{top:40px;height:46px;font-size:12px}" +
  ".ea-bento{grid-template-columns:1fr}.ea-col-r{padding-top:0}" +
  ".ea-duo-grid{grid-template-columns:1fr}" +
  ".ea-plan{width:42%;height:auto;aspect-ratio:1}.ea-p1{left:0}.ea-p2{left:29%;height:auto}.ea-p3{left:58%}" +
  ".ea-ball{width:48px;height:48px}.ea-ball svg{width:24px;height:24px}.ea-ball img{width:24px;height:24px;object-fit:contain}" +
  ".ea-trust-head{flex-direction:column;align-items:flex-start}" +
  "}" +
  // Small devices: stack hero & showcase buttons vertically (flex-col) so they never distort
  "@media (max-width:639px){" +
  ".ea-btns{flex-direction:column;width:100%;max-width:260px;gap:10px}" +
  ".ea-show .ea-btns{align-items:stretch}" +
  ".ea-btns .ea-btn{width:100%}" +
  "}" +
  "@media (prefers-reduced-motion:reduce){" +
  ".ea-w,.ea-late,.ea-fade,.ea-doodle,.ea-bcard,.ea-banner,.ea-banner img,.ea-arc div,.ea-plan,.ea-meet,.ea-arch,.ea-market-right,.ea-plans,.ea-rail-track,.ea-progress i{transition:none!important}" +
  ".ea-w{opacity:1;filter:none;transform:none}" +
  ".ea-late,.ea-fade,.ea-bcard,.ea-banner,.ea-meet,.ea-arch,.ea-market-right,.ea-plans,.ea-arc div{opacity:1;filter:none;transform:none}" +
  ".ea-logos-track{animation:none}" +
  "}" +
  ".ea-reduce .ea-w{transition:none;opacity:1;filter:none;transform:none}"
