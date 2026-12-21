// The drawings are decorative. They contain no measured data or axis labels.
(() => {
  const tau = Math.PI * 2;
  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const smooth = t => {
    const x = clamp(t);
    return x * x * x * (x * (x * 6 - 15) + 10);
  };
  const easeOutQuart = t => 1 - (1 - clamp(t)) ** 4;
  // Silky fast-to-slow deceleration curve: decisive initial sweep tapering smoothly all the way to lock without stalling early.
  const easeOutPoise = t => 1 - (1 - clamp(t)) ** 3.5;
  const easeInOutCubic = t => {
    const x = clamp(t);
    return x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
  };
  // Authentic 2nd-order underdamped step response (zeta ~ 0.66) blended C2-smoothly to 1.
  function underdamped(t, zeta = .66, wn = 6.2) {
    const x = clamp(t);
    if (x <= 0 || x >= 1) return x;
    const wd = wn * Math.sqrt(1 - zeta * zeta);
    const step = u => 1 - Math.exp(-zeta * wn * u) *
      (Math.cos(wd * u) + zeta / Math.sqrt(1 - zeta * zeta) * Math.sin(wd * u));
    return Math.max(0, step(x) + (1 - step(1)) * smooth(x));
  }
  function generator(seed) {
    return () => {
      seed = (1664525 * seed + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  function prepare(canvas, width, height, ratio = Math.min(2, devicePixelRatio || 1)) {
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    const ctx = canvas.getContext('2d');
    ctx.scale(ratio, ratio);
    return ctx;
  }

  function subject(canvas) {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    const compact = canvas.closest('.course-tile') !== null;
    // Supersample fine curves and nodes in the 50–60px home previews.
    const ctx = prepare(canvas, w, h, compact ? 2 : undefined);
    const dark = document.documentElement.dataset.theme === 'dark';
    const random = generator(174);
    const name = canvas.dataset.art;
    const foreground = getComputedStyle(canvas).getPropertyValue('--art').trim();
    const white = dark ? '#111729' : '#ffffff';
    const tint = alpha => 'rgba(' + foreground + ',' + alpha + ')';
    const scale = compact ? w/(name === 'control' ? 234 : 268) : Math.min(w/448, h/268);
    ctx.translate(w/2, h/2);
    ctx.scale(scale, scale);
    function path(points, stroke, width = 1, fill) {
      ctx.beginPath();
      for (const [x,y] of points) ctx.lineTo(x,y);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.lineWidth = width; ctx.strokeStyle = stroke; ctx.stroke(); }
    }
    function dot(x, y, radius, color) {
      if (!(radius > 0)) return;
      ctx.beginPath();
      ctx.arc(x,y,radius,0,tau);
      ctx.fillStyle = color;
      ctx.fill();
    }
    const range = Math.ceil(w/scale/2);
    const depth = Math.ceil(h/scale/2);
    // Clear in local drawing coordinates without resizing the backing store.
    const clear = () => ctx.clearRect(-range-1,-depth-1,2*range+2,2*depth+2);
    if (name === 'control') {
      // A travelling wave inside a fixed damping envelope. Sample markers
      // keep their horizontal position and track the same phase as the line.
      const markers = compact ? [-50,12,70] : [-136,-58,32,125];
      const decay = x => 109*Math.exp(-1.7*(x+range)/(2*range));
      const envelope = [];
      for (let x=-range; x<=range+2; x+=2) envelope.push(decay(x));
      const draw = seconds => {
        clear();
        // Continuous choreography synchronized with starField('control'):
        // 0.00..0.48s: two symmetric head stars illuminate cleanly as pure brightened 4-point crosses.
        // 0.26..1.92s: head stars fly along opposite semi-ellipses; primary curve stretches
        //              left-to-right in 1:1 horizontal lockstep with the upper flying star.
        // 1.86..2.84s: as both stars arrive, the damping ribbon plane unfolds smoothly
        //              while the 4 sample markers emerge onto the curve.
        const intro = compact || seconds >= 3.00;
        const flight = intro ? 1 : easeInOutCubic((seconds - .26) / 1.66);
        const headAngle = -.53 - (1 - flight) * 2.62;
        const starSpan = clamp((Math.cos(headAngle) - Math.cos(-3.15)) / (Math.cos(-.53) - Math.cos(-3.15)));
        const sweep = intro ? range + 4 : -range + (2 * range + 10) * starSpan;
        const fanOpen = intro ? 1 : smooth((seconds - 1.86) / .98);
        const phase = .52 - seconds*.68;
        const spread = (.008 + .048 * fanOpen) + .009*Math.sin(seconds*.65)*fanOpen;
        const wave = (x,j,amplitude) => (compact ? 1 : .9) *
          (3 + amplitude*Math.sin(12.5*(x+range)/(2*range) + phase + j*spread) + j*.92*fanOpen);
        function trace(j,alpha,width) {
          if (!intro && j !== 0 && fanOpen <= .006) return;
          if (!intro && seconds < .26) return;
          ctx.beginPath();
          let started = false;
          for (let k=0; k<envelope.length; k++) {
            const x = 2*k-range;
            if (!intro && x > sweep) break;
            const y = wave(x,j,envelope[k]);
            if (!started) { ctx.moveTo(x,y); started = true; }
            else ctx.lineTo(x,y);
          }
          if (!started) return;
          const lineFade = intro
            ? 1
            : j === 0
              ? smooth((seconds - .26) / .26)
              : fanOpen;
          ctx.strokeStyle = tint(alpha * lineFade);
          ctx.lineWidth = width;
          ctx.stroke();
        }
        for (let j=-25; j<=25; j+=compact ? 3 : 1) {
          trace(j,.12+.32*(1-Math.abs(j)/26),compact ? 1.9 : .78);
        }
        trace(0,1,compact ? 5 : 2);
        // Subtle luminous leading bead tracking the stretching primary curve beneath the upper star.
        if (!intro && seconds >= .26 && starSpan < .995) {
          const tipX = Math.min(range, sweep);
          const tipY = wave(tipX, 0, decay(tipX));
          const tipFade = smooth((seconds - .26) / .18) * (1 - smooth((starSpan - .82) / .18));
          if (tipFade > .02) {
            dot(tipX, tipY, 10, tint(.22 * tipFade));
            dot(tipX, tipY, 4.4, tint(.74 * tipFade));
            dot(tipX, tipY, 2.0, dark ? '#ffffff' : white);
          }
        }
        // Sample markers emerge gracefully onto the curve right as the wave plane unfolds.
        markers.forEach((x, idx) => {
          const lock = intro ? 1 : clamp((seconds - (1.92 + idx * .13)) / .56);
          if (lock <= 0) return;
          const pop = intro ? 1 : underdamped(lock, .66, 6.2);
          const y = wave(x,0,decay(x));
          if (!compact) {
            ctx.setLineDash([2,5]);
            path([[x,-depth*.63*smooth(lock)],[x,depth*.63*smooth(lock)]],tint(.24*smooth(lock)));
            ctx.setLineDash([]);
            if (!intro && lock < .98) {
              ctx.beginPath();
              ctx.arc(x, y, 4.0 + 12.5 * easeOutQuart(lock), 0, tau);
              ctx.strokeStyle = tint(.34 * (1 - smooth(lock)));
              ctx.lineWidth = 1;
              ctx.stroke();
            }
          }
          dot(x,y,(compact ? 9 : 4.4)*pop,tint(Math.min(1, lock * 1.6)));
          dot(x,y,(compact ? 5 : 2.6)*pop,white);
        });
      };
      return draw;
    } else if (name === 'database') {
      // Three coaxial storage layers. A moving read head illuminates one column at a time.
      const radius = compact ? 91 : 107;
      const tilt = .295;
      const height = 36;
      const step = compact ? 50 : 57;
      const gold = dark ? '255,220,143' : '248,146,44';
      const edge = compact ? 3.6 : 1.15;
      function ring(y,r,color,width) {
        ctx.beginPath();
        ctx.ellipse(0,y,r,r*tilt,0,0,tau);
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.stroke();
      }
      const side = ctx.createLinearGradient(-radius,0,radius,0);
      side.addColorStop(0,tint(.38));
      side.addColorStop(.3,tint(.08));
      side.addColorStop(.72,tint(.28));
      side.addColorStop(1,tint(.54));
      return seconds => {
        clear();
        const time = compact ? seconds+4 : seconds;
        const phase = time*.58;
        for (let k=1; k>=-1; k--) {
          const progress = smooth((time-.24-(1-k)*.32)/1.15);
          if (!progress) continue;
          const y = k*step - height/2 + (1-progress)*31 + k*2*Math.sin(time*.9);
          ctx.globalAlpha = progress;
          ctx.beginPath();
          ctx.ellipse(0,y,radius,radius*tilt,0,Math.PI,0,true);
          ctx.lineTo(radius,y+height);
          ctx.ellipse(0,y+height,radius,radius*tilt,0,0,Math.PI);
          ctx.closePath();
          ctx.fillStyle = white;
          ctx.fill();
          ctx.fillStyle = side;
          ctx.fill();
          ctx.strokeStyle = tint(.82);
          ctx.lineWidth = edge;
          ctx.stroke();
          const columns = compact ? 20 : 70;
          for (let i=1;i<columns;i++) {
            const angle = i*Math.PI/columns;
            const x = radius*Math.cos(angle);
            const top = y+radius*tilt*Math.sin(angle);
            const active = Math.max(0,Math.cos(angle-phase+k*.55))**18;
            path([[x,top+3],[x,top+height-3]],tint(.17+active*.64),compact?2:.85);
            if (!compact && (i+2*k)%4===0) {
              dot(x,top+height*.54,1.45+active,'rgba('+gold+','+(.62+active*.35)+')');
            }
          }
          // Narrow moving band along the front face, with a bright read position.
          const scan = .5+.485*Math.sin(phase*1.7-k*.94);
          const front = Math.acos(2*scan-1);
          const lineY = y+height*.7;
          ctx.beginPath();
          ctx.ellipse(0,lineY,radius,radius*tilt,0,front-.16,front+.16);
          ctx.strokeStyle = 'rgb('+gold+')';
          ctx.lineWidth = compact ? 4 : 2;
          ctx.stroke();
          const px = Math.cos(front)*radius, py = lineY+Math.sin(front)*radius*tilt;
          dot(px,py,compact?11:8,tint(.2));
          dot(px,py,compact?6:3.2,dark?'#fff5d8':'#fff');
          ring(y,radius,tint(.94),edge);
          ctx.fillStyle = white;
          ctx.fill();
          ctx.fillStyle = tint(.12);
          ctx.fill();
          for (let j=1;j<7;j++) ring(y,radius*j/7,tint(.17+j*.035),compact?1.8:.78);
          const a = phase - k*.55;
          const x = Math.cos(a)*radius*.85, z = Math.sin(a)*radius*.85*tilt;
          path([[0,y],[x,y+z]],tint(.74),edge);
          dot(0,y,compact?9:5,tint(.94));
          dot(x,y+z,compact?7:4,tint(.95));
          dot(x,y+z,compact?4:2.3,white);
        }
        ctx.globalAlpha = 1;
      };
    } else if (name === 'learning') {
      // Isometric layers with a sparse set of highlighted activations.
      if (!compact) ctx.scale(1.19,1.19);
      const project = (x,y,z) => [(x-y)*14, (x+y)*6.3+z*33];
      const makePlate = fn => {
        clear();
        fn();
        const off = document.createElement('canvas');
        off.width = canvas.width;
        off.height = canvas.height;
        off.getContext('2d').drawImage(canvas, 0, 0);
        return off;
      };
      const ratio = canvas.width / w;
      const paths = compact
        ? [[-2,2,0,0],[2,-2,0,-4],[0,0,-2,-2]]
        : [[-3,1,-2,-1],[-1,3,1,2],[3,1,2,-1],[1,-3,-1,-2]];
      const routes = paths.map(([x,y,u,v]) => {
        const nodes = [project(x,y,1), project(x,y,0), project(u,y,0), project(u,v,0), project(u,v,-1)];
        const distance = [0];
        for (let i=1; i<nodes.length; i++) {
          const [a,b] = nodes[i-1], [c,d] = nodes[i];
          distance.push(distance[i-1]+Math.hypot(c-a,d-b));
        }
        return { nodes, distance };
      });
      // Cache each isometric plane in exact z = 1 -> 0 -> -1 order so steady state
      // and compact home previews preserve identical PRNG vertex selection and z-order.
      const drops = {0: [], '-1': []};
      const drawPlane = (z, inlineDrops) => {
        const corners = [[-4,-4],[4,-4],[4,4],[-4,4],[-4,-4]].map(([x,y])=>project(x,y,z));
        const wash = ctx.createLinearGradient(-65,-60,58,70);
        wash.addColorStop(0,dark ? '#609fff9c' : '#4b86ff8c');
        wash.addColorStop(.58,tint(compact ? .29 : .18));
        wash.addColorStop(1,tint(.065));
        path(corners,tint(.88),compact ? 3.5 : 1.25,wash);
        for (let i=-4;i<=4;i+=compact ? 2 : 1) {
          path([project(i,-4,z),project(i,4,z)],tint(.32),.75);
          path([project(-4,i,z),project(4,i,z)],tint(.32),.75);
          for (let j=-4;j<=4;j+=compact ? 2 : 1) {
            const [x,y] = project(i,j,z);
            if (random() < (compact ? .18 : .055)) {
              if (!compact && z < 1) {
                if (inlineDrops) path([[x,y],[x,y+33]],tint(.6),1.1);
                else drops[z].push([x, y]);
              }
              dot(x,y,compact ? 5 : 2.5,tint(compact ? .95 : .68));
              dot(x,y,1.25,compact ? 'white' : tint(.52));
            } else dot(x,y,1.15,tint(.63));
          }
        }
      };
      const drawBuses = () => {
        for (const side of [-1,1]) {
          for (let i=-2;i<=2;i++) {
            const x = side*112, y = 33*i;
            path([[x, y*.5],[x+30*side,y*.5],[x+52*side,y],[range*side,y]],tint(.22),.8);
            dot(x+52*side,y,2,tint(.62));
          }
        }
      };
      const drawRoutes = () => {
        for (const { nodes } of routes) {
          path(nodes,tint(.58),compact ? 3 : 1.1);
          for (const [px,py] of nodes) {
            dot(px,py,compact ? 4 : 2.4,tint(.84));
            dot(px,py,1.2,white);
          }
        }
      };
      let busPlate, planePlates, dropPlates, routePlate, plate;
      if (compact) {
        plate = makePlate(() => {
          for (let z = 1; z >= -1; z--) drawPlane(z, true);
          drawRoutes();
        });
      } else {
        busPlate = makePlate(drawBuses);
        // idx 0: z=1 (bottom base), idx 1: z=0 (hidden middle), idx 2: z=-1 (top output)
        planePlates = [1, 0, -1].map(z => makePlate(() => drawPlane(z, false)));
        dropPlates = [0, -1].map(z => makePlate(() => {
          for (const [x, y] of drops[z]) path([[x,y],[x,y+33]],tint(.6),1.1);
        }));
        routePlate = makePlate(drawRoutes);
        plate = makePlate(() => {
          ctx.save();
          ctx.resetTransform();
          ctx.drawImage(busPlate, 0, 0);
          ctx.drawImage(planePlates[0], 0, 0);
          ctx.drawImage(planePlates[1], 0, 0);
          ctx.drawImage(dropPlates[0], 0, 0);
          ctx.drawImage(planePlates[2], 0, 0);
          ctx.drawImage(dropPlates[1], 0, 0);
          ctx.drawImage(routePlate, 0, 0);
          ctx.restore();
        });
      }
      const light = dark ? '#efeaff' : '#5328da';
      // Exact backing-store vertical pixel spacing between adjacent isometric planes (dz = 1).
      const layerGapPx = 33 * 1.19 * scale * ratio;

      // Precompute particle-to-plane builders for the middle plane (z = 0) on overview pages.
      // Using a dedicated generator preserves identical PRNG output for steady-state plates & compact tiles.
      let midCorners, midWash, midGrid, midFillers, builderSprite;
      if (!compact) {
        const midRng = generator(519);
        // Soft radial starlight sprite matching starField's delicate glow (no hard-edged polka-dots).
        builderSprite = document.createElement('canvas');
        builderSprite.width = builderSprite.height = 48;
        const sc = builderSprite.getContext('2d');
        const sg = sc.createRadialGradient(24, 24, 0, 24, 24, 24);
        sg.addColorStop(0, dark ? '#ffffff' : 'rgb(' + foreground + ')');
        sg.addColorStop(.16, dark ? 'rgba(232,220,255,.88)' : tint(.82));
        sg.addColorStop(.42, tint(.30));
        sg.addColorStop(1, tint(0));
        sc.fillStyle = sg;
        sc.fillRect(0, 0, 48, 48);

        midCorners = [[-4,-4],[4,-4],[4,4],[-4,4],[-4,-4]].map(([x,y])=>project(x,y,0));
        midWash = ctx.createLinearGradient(-65,-60,58,70);
        midWash.addColorStop(0,dark ? '#609fff9c' : '#4b86ff8c');
        midWash.addColorStop(.58,tint(.18));
        midWash.addColorStop(1,tint(.065));
        midGrid = [];
        for (let i = -4; i <= 4; i++) {
          const row = [];
          for (let j = -4; j <= 4; j++) {
            const [tx, ty] = project(i, j, 0);
            const rNorm = Math.hypot(i, j) / 5.66;
            const a0 = Math.atan2(ty, tx) + (midRng() - .5) * 1.35 + (midRng() < .5 ? .55 : -.55);
            const dist = 132 + midRng() * 170;
            row.push({
              tx, ty,
              ox: Math.cos(a0) * dist,
              oy: Math.sin(a0) * dist * .68,
              delay: .01 + rNorm * .20 + midRng() * .11,
              dur: 1.24 + midRng() * .18,
              swirlSign: midRng() < .5 ? 1 : -1,
              size: .78 + midRng() * .52,
              border: Math.abs(i) === 4 || Math.abs(j) === 4,
              bright: midRng() < .26
            });
          }
          midGrid.push(row);
        }
        midFillers = Array.from({length: 84}, () => {
          const onEdge = midRng() < .42;
          let gx, gy;
          if (onEdge) {
            const side = Math.floor(midRng() * 4);
            const u = -4 + midRng() * 8;
            gx = side === 0 ? -4 : side === 1 ? 4 : u;
            gy = side === 2 ? -4 : side === 3 ? 4 : u;
          } else {
            gx = -4 + midRng() * 8;
            gy = -4 + midRng() * 8;
          }
          const [tx, ty] = project(gx, gy, 0);
          const a0 = Math.atan2(ty, tx) + (midRng() - .5) * 1.4;
          const dist = 142 + midRng() * 178;
          return {
            tx, ty,
            ox: Math.cos(a0) * dist,
            oy: Math.sin(a0) * dist * .72,
            delay: .01 + midRng() * .30,
            dur: 1.18 + midRng() * .22,
            swirlSign: midRng() < .5 ? 1 : -1,
            size: .65 + midRng() * .68,
            glow: midRng() < .28
          };
        });
      }

      const drawMicroDiamond = (x, y, r, color) => {
        if (!(r > 0)) return;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(x, y - r);
        ctx.lineTo(x + r * 1.25, y);
        ctx.lineTo(x, y + r);
        ctx.lineTo(x - r * 1.25, y);
        ctx.closePath();
        ctx.fill();
      };

      const drawMidAssembly = (seconds, fadeOut) => {
        if (fadeOut <= .01) return;
        const pos = [];
        for (let r = 0; r < 9; r++) {
          const rowPos = [];
          for (let c = 0; c < 9; c++) {
            const n = midGrid[r][c];
            const loc = clamp((seconds - n.delay) / n.dur);
            // Fast-to-slow poised ease-out: sweeping initial entry tapering smoothly into stillness.
            const p = easeOutPoise(loc);
            const rem = 1 - p;
            const sw = rem * .46 * n.swirlSign;
            const cs = Math.cos(sw), sn = Math.sin(sw);
            const sx = n.ox * cs - n.oy * sn;
            const sy = n.ox * sn + n.oy * cs;
            rowPos.push({
              x: sx + (n.tx - sx) * p,
              y: sy + (n.ty - sy) * p,
              p, loc, n
            });
          }
          pos.push(rowPos);
        }
        // Translucent surface fill emerges organically as particles decelerate into the lattice.
        const washP = smooth((seconds - .42) / 1.12) * fadeOut;
        if (washP > .01) {
          ctx.globalAlpha = washP;
          path(midCorners, null, 0, midWash);
        }
        // Knit grid segments and outer perimeter between neighbor nodes as they glide into alignment.
        ctx.lineCap = 'round';
        for (let r = 0; r < 9; r++) {
          for (let c = 0; c < 9; c++) {
            const cur = pos[r][c];
            if (cur.p <= .74) continue;
            if (c < 8) {
              const nxt = pos[r][c + 1];
              const ready = smooth((Math.min(cur.p, nxt.p) - .74) / .26) * fadeOut;
              if (ready > .01) {
                const isEdge = r === 0 || r === 8;
                ctx.globalAlpha = ready;
                path([[cur.x, cur.y], [nxt.x, nxt.y]], tint(isEdge ? .88 : .32), isEdge ? 1.25 : .75);
              }
            }
            if (r < 8) {
              const nxt = pos[r + 1][c];
              const ready = smooth((Math.min(cur.p, nxt.p) - .74) / .26) * fadeOut;
              if (ready > .01) {
                const isEdge = c === 0 || c === 8;
                ctx.globalAlpha = ready;
                path([[cur.x, cur.y], [nxt.x, nxt.y]], tint(isEdge ? .88 : .32), isEdge ? 1.25 : .75);
              }
            }
          }
        }
        // Draw the 81 converging lattice builder particles with velocity-proportional trails tapering to stillness.
        for (let r = 0; r < 9; r++) {
          for (let c = 0; c < 9; c++) {
            const { x, y, p, loc, n } = pos[r][c];
            if (loc <= .01) continue;
            const alpha = smooth(loc * 5.2) * fadeOut;
            const speed = (1 - loc) ** 2.5 * smooth(loc * 7.5);
            if (speed > .05) {
              const vx = n.tx - x, vy = n.ty - y;
              const vlen = Math.hypot(vx, vy) || 1;
              const tail = Math.min(vlen * .52, speed * (8.5 + n.size * 5.0));
              ctx.globalAlpha = alpha * .30 * speed;
              path([[x, y], [x - vx / vlen * tail, y - vy / vlen * tail]], dark ? '#c4d8ff' : tint(.72), .68);
            }
            const lockFlash = Math.sin(clamp((loc - .62) / .38) * Math.PI) * .85;
            if (lockFlash > .04 || (n.bright && speed > .08)) {
              const gr = (3.3 + lockFlash * 3.4 + speed * 1.4) * n.size;
              ctx.globalAlpha = alpha * (.44 + lockFlash * .54);
              ctx.drawImage(builderSprite, x - gr, y - gr, gr * 2, gr * 2);
              ctx.globalAlpha = alpha;
              drawMicroDiamond(x, y, (1.02 + lockFlash * .48) * n.size, dark ? '#f4efff' : light);
            } else {
              ctx.globalAlpha = alpha;
              if (speed > .12) drawMicroDiamond(x, y, (.95 + speed * .46) * n.size, tint(.72 + speed * .24));
              else dot(x, y, 1.15, tint(.63));
            }
          }
        }
        // Draw the 84 delicate filler micro-diamonds streaming fast-to-slow into the plane and dissolving smoothly.
        for (const f of midFillers) {
          const loc = clamp((seconds - f.delay) / f.dur);
          if (loc <= .01) continue;
          const p = easeOutPoise(loc);
          const rem = 1 - p;
          const sw = rem * .48 * f.swirlSign;
          const cs = Math.cos(sw), sn = Math.sin(sw);
          const sx = f.ox * cs - f.oy * sn;
          const sy = f.ox * sn + f.oy * cs;
          const x = sx + (f.tx - sx) * p;
          const y = sy + (f.ty - sy) * p;
          const dissolve = (1 - smooth((loc - .66) / .34)) * smooth(loc * 5.5) * fadeOut;
          if (dissolve <= .015) continue;
          const speed = (1 - loc) ** 2.4 * smooth(loc * 7.5);
          if (speed > .06) {
            const vx = f.tx - x, vy = f.ty - y;
            const vlen = Math.hypot(vx, vy) || 1;
            const tail = Math.min(vlen * .48, speed * (7.5 + f.size * 4.2));
            ctx.globalAlpha = dissolve * .26 * speed;
            path([[x, y], [x - vx / vlen * tail, y - vy / vlen * tail]], dark ? '#d2c8ff' : tint(.68), .6);
          }
          if (f.glow) {
            const gr = f.size * (3.5 + speed * 2.2);
            ctx.globalAlpha = dissolve * (.46 + .42 * speed);
            ctx.drawImage(builderSprite, x - gr, y - gr, gr * 2, gr * 2);
          }
          ctx.globalAlpha = dissolve * (.62 + .38 * speed);
          drawMicroDiamond(x, y, f.size * (.92 + speed * .40), speed > .22 ? (dark ? '#ebe3ff' : light) : tint(.82));
        }
        ctx.globalAlpha = 1;
      };

      return seconds => {
        // Continuous symmetric choreography synchronized with starField('learning'):
        // 0.00..1.72s: fast-to-slow (easeOutPoise) convergence of outer wings and 165 middle-plane
        //              builder particles, decelerating smoothly into poised architectural alignment.
        // 1.54..2.34s: restrained luminous isometric breath right as convergence locks.
        // 1.62..2.84s: top (z=-1) and bottom (z=1) planes glide UP and DOWN with matching easeOutPoise.
        // 1.96..3.16s: vertical axons, side buses, routes & forward activation pulses flow in.
        const intro = compact || seconds >= 3.16;
        ctx.save();
        ctx.resetTransform();
        ctx.clearRect(0,0,canvas.width,canvas.height);
        if (intro) {
          ctx.drawImage(plate,0,0);
        } else {
          const midPlateAlpha = smooth((seconds - 1.52) / .22);
          const splitRaw = clamp((seconds - 1.62) / 1.22);
          const split = easeOutPoise(splitRaw);
          const splitAlpha = smooth((seconds - 1.62) / .34);
          const dropAlpha = smooth((split - .64) / .36);
          const busAlpha = smooth((seconds - 1.96) / .68);
          const routeAlpha = smooth((seconds - 2.14) / .68);

          if (busAlpha > .005) {
            ctx.globalAlpha = busAlpha;
            ctx.drawImage(busPlate, 0, 0);
          }
          // Bottom plane (z=1, idx 0): glides DOWN from middle plane once formed.
          if (splitRaw > 0 && splitAlpha > .005) {
            ctx.globalAlpha = splitAlpha;
            ctx.drawImage(planePlates[0], 0, -layerGapPx * (1 - split));
          }
          // Pre-rendered middle plane plate crossfades seamlessly in right as assembly completes.
          if (midPlateAlpha > .005) {
            ctx.globalAlpha = midPlateAlpha;
            ctx.drawImage(planePlates[1], 0, 0);
          }
          if (dropAlpha > .005) {
            ctx.globalAlpha = dropAlpha;
            ctx.drawImage(dropPlates[0], 0, -layerGapPx * .35 * (1 - split));
          }
          // Top plane (z=-1, idx 2): glides UP from middle plane once formed.
          if (splitRaw > 0 && splitAlpha > .005) {
            ctx.globalAlpha = splitAlpha;
            ctx.drawImage(planePlates[2], 0, layerGapPx * (1 - split));
          }
          if (dropAlpha > .005) {
            ctx.globalAlpha = dropAlpha;
            ctx.drawImage(dropPlates[1], 0, layerGapPx * .35 * (1 - split));
          }
          if (routeAlpha > .005) {
            ctx.globalAlpha = routeAlpha;
            ctx.drawImage(routePlate, 0, 0);
          }
          ctx.globalAlpha = 1;
        }
        ctx.restore();
        // Draw live particle-assembled middle plane in local isometric coordinates during 0..1.76s.
        if (!intro && seconds < 1.78) {
          drawMidAssembly(seconds, 1 - smooth((seconds - 1.56) / .20));
        }
        // Restrained, architectural luminous sheen right at the poised convergence moment (1.52..2.34s).
        if (!intro && seconds > 1.50 && seconds < 2.36) {
          const lockT = clamp((seconds - 1.52) / .82);
          const breath = Math.sin(lockT * Math.PI) * (1 - lockT * .30);
          if (breath > .01) {
            const echoScale = 1 + .095 * easeOutPoise(lockT);
            const echoCorners = midCorners.map(([cx0, cy0]) => [cx0 * echoScale, cy0 * echoScale]);
            ctx.globalAlpha = breath * (dark ? .44 : .34);
            path(midCorners, dark ? '#f2ecff' : light, 1.55);
            ctx.globalAlpha = breath * (dark ? .34 : .26);
            path(echoCorners, dark ? '#b8d2ff' : tint(.82), .95);
            ctx.globalAlpha = 1;
          }
        }
        const pulseClock = compact ? seconds : Math.max(0, seconds - 2.26);
        if (!compact && seconds < 2.26) return;
        const pulseFade = intro ? 1 : smooth((seconds - 2.26) / .62);
        routes.forEach(({nodes,distance},i) => {
          const t = (pulseClock/(compact ? 4.4 : 5.6) + i/routes.length + (compact ? .05 : .82)) % 1;
          for (let k=12; k>=0; k--) {
            const total = distance[distance.length-1];
            const length = t*(total+64)-k*(compact ? 2.2 : 1.15);
            if (length<0 || length>=total) continue;
            const n = distance.findIndex(end => end>length)-1;
            const fraction = (length-distance[n])/(distance[n+1]-distance[n]);
            const [x,y] = nodes[n], [u,v] = nodes[n+1];
            const px = x+(u-x)*fraction, py = y+(v-y)*fraction;
            ctx.globalAlpha = pulseFade*Math.min(1,length/7,(total-length)/7)*(1-k/13);
            if (!k) {
              dot(px,py,compact ? 15 : 8,tint(.23));
              dot(px,py,compact ? 9 : 3.5,light);
              dot(px,py,compact ? 4.5 : 1.6,'white');
            } else dot(px,py,compact ? 3 : 1.35,light);
          }
          ctx.globalAlpha = 1;
        });
      };
    } else {
      // Sample a trefoil tube in a moving orthonormal frame. A depth cue
      // and a cool rim light reveal the front crossings of the point cloud.
      if (!compact) ctx.scale(.89,.89);
      const slices = compact ? 100 : 236;
      const rings = compact ? 22 : 44;
      const cloud = [];
      const colors = dark ? ['#6efde0','#43d9de','#75b8ff'] : ['#00ad96','#008892','#2464c0'];
      for (let i=0; i<slices; i++) {
        const uNorm = i / slices;
        const t = uNorm * tau;
        const x = Math.sin(t)+2*Math.sin(2*t);
        const y = Math.cos(t)-2*Math.cos(2*t);
        const z = -Math.sin(3*t);
        const dx = Math.cos(t)+4*Math.cos(2*t);
        const dy = -Math.sin(t)+4*Math.sin(2*t);
        const dz = -3*Math.cos(3*t);
        const xy = Math.hypot(dx,dy);
        const len = Math.hypot(xy,dz);
        for (let j=0; j<rings; j++) {
          const a = tau*j/rings + 2*t;
          const u = Math.cos(a), v = Math.sin(a);
          const nx = (-dy*u - dx*dz*v/len)/xy;
          const ny = (dx*u - dy*dz*v/len)/xy;
          const nz = xy*v/len;
          const dust = random() < .012 && !compact;
          const r = .73 + (dust ? random()*.58 : 0);
          const px = x+r*nx, py = y+r*ny, pz = z+r*nz;
          const burst = compact ? 0 : .45 + random() * .75;
          const sx = nx * burst + (random() - .5) * .35;
          const sy = ny * burst + (random() - .5) * .35;
          const sz = nz * burst + (random() - .5) * .55;
          cloud.push({px,py,pz,nx,ny,nz,dust,u:uNorm,sx,sy,sz});
        }
      }
      // Rotate positions and normals together. Depth bins avoid sorting
      // thousands of particles every frame while keeping near surfaces on top.
      const layers = Array.from({length:16},()=>[]);
      const spectrum = ctx.createLinearGradient(-84,-58,100,76);
      colors.forEach((color,i)=>spectrum.addColorStop(i/2,color));
      return seconds => {
        ctx.clearRect(-range*1.2,-depth*1.2,range*2.4,depth*2.4);
        for (const layer of layers) layer.length = 0;
        // Continuous center-out vortex bloom synchronized with starField('vision'):
        // 0.00..2.65s: as surrounding particles spiral outward from the center vortex,
        // the 3D trefoil unwinds and materializes from the same core, completing lock
        // at the exact moment the surrounding vortex particles arrive in orbit.
        const intro = compact || seconds >= 2.90;
        const spinBoost = intro ? 0 : .70 * (1 - easeOutQuart(seconds / 2.85));
        const roll = .35 - spinBoost + seconds*tau/(compact ? 36 : 52);
        const tilt = .38*Math.sin(seconds*.29);
        const pitch = .22*Math.cos(seconds*.23);
        const a = Math.cos(roll), b = Math.sin(roll);
        const c = Math.cos(tilt), d = Math.sin(tilt);
        const e = Math.cos(pitch), f = Math.sin(pitch);
        const settled = intro ? 1 : smooth((seconds - 2.22) / .63);
        const cut = -.34 + .22 * settled;
        for (const p of cloud) {
          let px = p.px, py = p.py, pz = p.pz, fadeIn = 1, scanGlow = 0;
          if (!intro) {
            const loc = clamp((seconds + .06 - p.u * .66) / 2.20);
            if (loc <= 0) continue;
            const grow = 1 - (1 - loc) ** 3;
            const rem = 1 - grow;
            // Helical vortex expansion from the central core into the exact 3D trefoil surface.
            const rad = .12 + .88 * grow;
            const twist = rem ** 1.35 * 2.6;
            const ct = Math.cos(twist), st = Math.sin(twist);
            const rx0 = (p.px * ct - p.py * st) * rad;
            const ry0 = (p.px * st + p.py * ct) * rad;
            px = rx0 + p.sx * rem;
            py = ry0 + p.sy * rem;
            pz = p.pz * rad + p.sz * rem;
            fadeIn = smooth(loc * 1.65);
            scanGlow = Math.sin(loc * Math.PI) ** 2 * .26;
          }
          const x = a*px-b*py, y = b*px+a*py;
          const z = c*pz-d*x;
          const nz = c*p.nz-d*(a*p.nx-b*p.ny);
          const normal = e*nz-f*(b*p.nx+a*p.ny);
          if (!p.dust && normal < cut) continue;
          const depthVal = e*z-f*y;
          const persp = 34/(1-depthVal*.044);
          p.x = persp*(c*x+d*pz);
          p.y = persp*(e*y+f*z);
          p.light = Math.max(0,normal) + scanGlow;
          const rimOpen = Math.min(1, Math.max(.22, (normal+.35)*3.2));
          const rimSteady = Math.min(1, Math.max(0, (normal+.12)*6));
          const rim = rimOpen + (rimSteady - rimOpen) * settled;
          p.alpha = Math.min(1, (.48+.093*depthVal+p.light*.23)*rim) * fadeIn;
          layers[Math.min(15,Math.max(0,Math.floor(depthVal*2.4+8)))].push(p);
        }
        for (let n=0; n<layers.length; n++) {
          for (const p of layers[n]) {
            ctx.globalAlpha = (p.dust ? .2 : p.alpha);
            const radius = p.dust ? .72 : .89+p.light*.54;
            dot(p.x,p.y,compact ? radius*2.55 : radius,spectrum);
          }
        }
        ctx.globalAlpha = 1;
      };
    }
  }

  // One clock drives all three small previews. There are no extra controls
  // inside the linked course names, and only visible canvases are painted.
  function animateTiles(canvases, button) {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const print = matchMedia('print');
    // Touch-first devices start with a still preview. Users can opt in
    // with the same footer control that pauses motion on desktop.
    const coarse = matchMedia('(pointer: coarse)');
    button.classList.toggle('paused',coarse.matches);
    const renderers = new Map();
    const visible = new Set();
    let frame, last, seconds = 0;
    function tick(now) {
      if (last == null || now-last >= 31) {
        if (last != null) seconds += Math.min(80,now-last)/1000;
        last = now;
        for (const canvas of visible) renderers.get(canvas)?.(seconds);
      }
      frame = requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(frame);
      last = null;
      const paused = button.classList.contains('paused');
      button.hidden = reduced.matches || print.matches;
      button.title = paused ? '播放首页动画' : '暂停首页动画';
      button.setAttribute('aria-label',button.title);
      if (visible.size && !paused && !button.hidden && !document.hidden && !touching) frame = requestAnimationFrame(tick);
    }
    function setup(canvas) {
      const draw = subject(canvas);
      renderers.set(canvas,draw);
      draw?.(seconds);
    }
    let touching = false;
    function touch(event) {
      touching = event.touches.length > 0;
      sync();
    }
    for (const event of ['touchstart','touchend','touchcancel']) {
      document.addEventListener(event,touch,{passive:true});
    }
    const resize = new ResizeObserver(entries => entries.forEach(entry=>setup(entry.target)));
    const visibility = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      }
      sync();
    });
    canvases.forEach(canvas => {
      resize.observe(canvas);
      visibility.observe(canvas);
    });
    button.addEventListener('click', () => {
      button.classList.toggle('paused');
      sync();
    });
    document.addEventListener('review-theme',()=>canvases.forEach(setup));
    document.addEventListener('visibilitychange',sync);
    reduced.addEventListener('change',sync);
    print.addEventListener('change',sync);
  }

  // Course overviews retain their own playback control and timing.
  // Each subject has its own particle geometry, palette and opening choreography,
  // sharing the illustration clock so pause, printing and reduced motion stay in sync.
  function starField(canvas) {
    if (!canvas) return;
    const intro = canvas.parentElement;
    const kind = document.body.dataset.subject || intro.querySelector('[data-art]')?.dataset.art || 'control';
    // Kinetic cursor tracker: moving the cursor organically scatters nearby particles,
    // while pausing or leaving lets every particle glide back to its native moving orbit.
    const mouse = {
      x: 0, y: 0, lastX: 0, lastY: 0,
      vx: 0, vy: 0,
      active: false, hasPos: false, moved: false,
      idleTime: 99, lastEventMs: 0
    };
    let previous = 0;
    intro.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') return;
      const box = canvas.getBoundingClientRect();
      const nx = e.clientX - box.left;
      const ny = e.clientY - box.top;
      const now = performance.now();
      if (!mouse.hasPos || now - mouse.lastEventMs > 180) {
        mouse.lastX = nx;
        mouse.lastY = ny;
        mouse.hasPos = true;
      }
      mouse.x = nx;
      mouse.y = ny;
      mouse.active = true;
      mouse.moved = true;
      mouse.idleTime = 0;
      mouse.lastEventMs = now;
    });
    intro.addEventListener('pointerleave', () => {
      mouse.active = false;
      mouse.hasPos = false;
      mouse.moved = false;
      mouse.vx = 0;
      mouse.vy = 0;
    });
    return () => {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      const ctx = prepare(canvas,w,h,Math.min(1.6,devicePixelRatio || 1));
      const seeds = {control:761, learning:883, vision:947, database:1543};
      const random = generator(seeds[kind] || 761);
      // Dedicated PRNG for per-particle scatter/recovery physics so resting star fields stay identical.
      const physRng = generator((seeds[kind] || 761) + 4099);
      const dark = document.documentElement.dataset.theme === 'dark';
      const tint = getComputedStyle(intro).getPropertyValue('--art').trim();
      const palettes = {
        control: dark
          ? [tint, '128,214,255', '206,228,255', '255,216,156']
          : [tint, '16,134,216', '68,112,208', '52,152,226'],
        learning: dark
          ? [tint, '124,176,255', '222,140,255', '240,230,255']
          : [tint, '56,98,226', '156,60,202', '104,68,218'],
        database: dark
          ? [tint, '255,212,135', '255,137,92', '255,238,178']
          : [tint, '242,153,34', '201,82,19', '236,121,37'],
        vision: dark
          ? [tint, '106,252,222', '112,186,255', '216,255,248']
          : [tint, '0,164,142', '32,102,196', '12,142,164']
      };
      const colors = palettes[kind] || palettes.control;
      const sprites = colors.map(rgb=>{
        const star = document.createElement('canvas');
        star.width = star.height = 80;
        const c = star.getContext('2d');
        const g = c.createRadialGradient(40,40,0,40,40,40);
        g.addColorStop(0,dark?'#fff':'rgb('+rgb+')');
        for (const [t,a] of [[.103,.99],[.16,.48],[.34,.16],[1,0]]) g.addColorStop(t,'rgba('+rgb+','+a+')');
        c.fillStyle = g;
        c.fillRect(0,0,80,80);
        return star;
      });
      const mobile = w < 700;
      const cx = w*.5, cy = h*(mobile ? .74 : .51);
      // Keep symmetric orbit endpoints comfortably inside both viewport margins (leaving room for full cross-star rays).
      const rx = Math.min(w*(mobile ? .46 : .32), h*1.48, w - cx - (mobile ? 24 : 54));
      const ry = h*(mobile ? .194 : .402);
      const count = Math.round(Math.min(3050,w*h/236));
      const pickTone = i => {
        const p = random();
        if (kind === 'control') return p < (dark ? .065 : .10) ? 3 : p < .22 ? 2 : i % 3 === 0 ? 1 : 0;
        if (kind === 'learning') return p < .11 ? 3 : p < .31 ? 2 : i % 3 === 0 ? 1 : 0;
        return p < .09 ? 3 : p < .29 ? 2 : i % 3 === 0 ? 1 : 0;
      };
      const keypointCount = 9;
      const stars = Array.from({length:count},(_,i)=>{
        const isControlHead = kind === 'control' && i < 2;
        const isKeypoint = kind === 'vision' && i < keypointCount;
        const u = isControlHead
          ? 0
          : isKeypoint
            ? (i / keypointCount + .04 + (random() - .5) * .025) % 1
            : .012 + random()*.988;
        const field = i > 12 && i % 5 === 0;
        const scatter = isKeypoint
          ? (random() - .5) * .16
          : (random()+random()+random()-1.5)*(.026+u*.52);
        const size = random()**4;
        const layer = (i % 3) - 1;
        const gaussAngle = random() * tau;
        const gaussRad = .55 + .85 * Math.sqrt(random());
        const kSpring = 22 + physRng() * 8;
        const zeta = .91 + physRng() * .07;
        const turbAngle = (physRng() - .5) * 1.75;
        return {
          u, field, arm: i % 2, layer, scatter,
          x: w*random(), y: h*random(),
          ox: cx + Math.cos(gaussAngle) * rx * 1.32 * gaussRad,
          oy: cy + Math.sin(gaussAngle) * ry * 1.36 * gaussRad,
          jitter: random(),
          phase: random()*tau,
          tone: pickTone(i),
          r: .38 + size*1.12,
          a: .32 + .68*random(),
          hub: kind === 'learning' && !field && i < 48,
          keypoint: isKeypoint,
          kpGroup: i % 3,
          prism: kind === 'vision' && !field && i < 3,
          dx: 0, dy: 0, vx: 0, vy: 0,
          kSpring,
          damp: 2 * zeta * Math.sqrt(kSpring),
          turbCos: Math.cos(turbAngle),
          turbSin: Math.sin(turbAngle),
          turbGain: .65 + physRng() * .70
        };
      });

      const drawGlow = (x,y,size,tone,flare)=>{
        if (!(size > 0)) return;
        ctx.drawImage(sprites[tone],x-size,y-size,size*2,size*2);
        if (!flare) return;
        ctx.fillStyle = dark?'#fff':'rgb('+colors[tone]+')';
        for (let i=0;i<2;i++) {
          const d = size*(i ? .89 : .038), b = size*(i ? .038 : .89);
          ctx.beginPath();
          ctx.moveTo(x-d,y);ctx.lineTo(x,y-b);ctx.lineTo(x+d,y);ctx.lineTo(x,y+b);
          ctx.fill();
        }
      };
      const drawDiamond = (x, y, r, rgb) => {
        ctx.fillStyle = 'rgb(' + rgb + ')';
        ctx.beginPath();
        ctx.moveTo(x, y - r);
        ctx.lineTo(x + r * 1.15, y);
        ctx.lineTo(x, y + r);
        ctx.lineTo(x - r * 1.15, y);
        ctx.closePath();
        ctx.fill();
      };
      const drawReticle = (x, y, armLen, tone, alpha) => {
        ctx.strokeStyle = dark ? 'rgba(220,255,248,' + alpha + ')' : 'rgba(' + colors[tone] + ',' + alpha + ')';
        ctx.lineWidth = .95;
        ctx.beginPath();
        ctx.moveTo(x - armLen, y); ctx.lineTo(x - armLen * .34, y);
        ctx.moveTo(x + armLen * .34, y); ctx.lineTo(x + armLen, y);
        ctx.moveTo(x, y - armLen); ctx.lineTo(x, y - armLen * .34);
        ctx.moveTo(x, y + armLen * .34); ctx.lineTo(x, y + armLen);
        ctx.stroke();
      };

      // Keep the response close to the swept pointer path, even during fast passes.
      const radius = mobile ? 46 : 68;
      const radius2 = radius * radius;
      const maxDisp = mobile ? 22 : 32;
      const maxSpeed = mobile ? 145 : 205;
      const scattered = {x: 0, y: 0, e: 0};
      const hubs = [];
      return time=>{
        const dt = Math.max(0, Math.min(.05, time - previous));
        previous = time;
        let disturbStrength = 0;
        let segX0 = mouse.x, segY0 = mouse.y, segX1 = mouse.x, segY1 = mouse.y;
        let segDx = 0, segDy = 0, segLen2 = 0;
        let minBoxX = 0, maxBoxX = 0, minBoxY = 0, maxBoxY = 0;
        let dirX = 0, dirY = 0;
        if (dt > 0) {
          if (mouse.active && mouse.moved) {
            segX0 = mouse.lastX;
            segY0 = mouse.lastY;
            segX1 = mouse.x;
            segY1 = mouse.y;
            segDx = segX1 - segX0;
            segDy = segY1 - segY0;
            segLen2 = segDx * segDx + segDy * segDy;
            let ivx = segDx / dt, ivy = segDy / dt;
            const ispd = Math.hypot(ivx, ivy);
            if (ispd > 1600) {
              ivx = ivx / ispd * 1600;
              ivy = ivy / ispd * 1600;
            }
            const blend = 1 - Math.exp(-dt * 22);
            mouse.vx += (ivx - mouse.vx) * blend;
            mouse.vy += (ivy - mouse.vy) * blend;
            mouse.lastX = mouse.x;
            mouse.lastY = mouse.y;
            mouse.moved = false;
            mouse.idleTime = 0;
          } else {
            mouse.idleTime += dt;
            const decay = Math.exp(-dt * 12);
            mouse.vx *= decay;
            mouse.vy *= decay;
          }
          const mSpeed = Math.hypot(mouse.vx, mouse.vy);
          if (mouse.active && mouse.idleTime < .12 && mSpeed > 10) {
            disturbStrength = clamp(mSpeed / 28) * (.48 + .92 * clamp(mSpeed / 420)) * Math.exp(-mouse.idleTime * 19);
            dirX = mouse.vx / mSpeed;
            dirY = mouse.vy / mSpeed;
            minBoxX = Math.min(segX0, segX1) - radius;
            maxBoxX = Math.max(segX0, segX1) + radius;
            minBoxY = Math.min(segY0, segY1) - radius;
            maxBoxY = Math.max(segY0, segY1) + radius;
          }
        }

        const applyScatter = (s, hx, hy, massScale = 1) => {
          let x0 = hx + s.dx;
          let y0 = hy + s.dy;
          if (dt > 0) {
            if (disturbStrength > .005 && massScale > 0 &&
                x0 >= minBoxX && x0 <= maxBoxX && y0 >= minBoxY && y0 <= maxBoxY) {
              let qx = segX1, qy = segY1;
              if (segLen2 > 1) {
                const proj = clamp(((x0 - segX0) * segDx + (y0 - segY0) * segDy) / segLen2);
                qx = segX0 + segDx * proj;
                qy = segY0 + segDy * proj;
              }
              const rx0 = x0 - qx, ry0 = y0 - qy;
              const dist2 = rx0 * rx0 + ry0 * ry0;
              if (dist2 < radius2) {
                const dist = Math.sqrt(dist2);
                const t = 1 - dist / radius;
                const falloff = t * t * (3 - 2 * t);
                let nx, ny;
                if (dist > .5) {
                  nx = rx0 / dist;
                  ny = ry0 / dist;
                } else {
                  nx = Math.cos(s.phase);
                  ny = Math.sin(s.phase);
                }
                const push = (480 + 340 * s.turbGain) * disturbStrength * falloff * massScale;
                const wx = mouse.vx * s.turbCos - mouse.vy * s.turbSin;
                const wy = mouse.vx * s.turbSin + mouse.vy * s.turbCos;
                const wake = .32 * s.turbGain * falloff * massScale;
                // Subtle cross-stream fan dispersion so particles scatter cleanly to both sides of the brush path.
                const curl = 90 * s.turbSin * disturbStrength * falloff * massScale;
                s.vx += (nx * push + wx * wake - dirY * curl) * dt * 4.4;
                s.vy += (ny * push + wy * wake + dirX * curl) * dt * 4.4;
                const spd = Math.hypot(s.vx, s.vy);
                if (spd > maxSpeed) {
                  s.vx = s.vx / spd * maxSpeed;
                  s.vy = s.vy / spd * maxSpeed;
                }
              }
            }
            if (s.dx !== 0 || s.dy !== 0 || s.vx !== 0 || s.vy !== 0) {
              s.vx += (-s.kSpring * s.dx - s.damp * s.vx) * dt;
              s.vy += (-s.kSpring * s.dy - s.damp * s.vy) * dt;
              s.dx += s.vx * dt;
              s.dy += s.vy * dt;
              const disp = Math.hypot(s.dx, s.dy);
              if (disp > maxDisp) {
                s.dx = s.dx / disp * maxDisp;
                s.dy = s.dy / disp * maxDisp;
              }
              if (Math.abs(s.dx) < .03 && Math.abs(s.dy) < .03 && Math.abs(s.vx) < .08 && Math.abs(s.vy) < .08) {
                s.dx = s.dy = s.vx = s.vy = 0;
              }
              x0 = hx + s.dx;
              y0 = hy + s.dy;
            }
          }
          scattered.x = x0;
          scattered.y = y0;
          scattered.e = (s.dx === 0 && s.dy === 0 && s.vx === 0 && s.vy === 0)
            ? 0
            : clamp(Math.hypot(s.dx, s.dy) / 52 * .7 + Math.hypot(s.vx, s.vy) / 260 * .5);
        };

        ctx.clearRect(0,0,w,h);
        const fadeAt = (x, y) => Math.max(0,Math.min(1,y/46,(h-y)/46,mobile?(y/h-.4)*6:Math.min(x,w-x)/65));

        if (kind === 'control') {
          // Storyboard 1 (minimalist & noble):
          // 0.00..0.48s: two symmetric head stars brighten purely as clean 4-point cross stars.
          // 0.26..1.92s: head stars fly counter-wise along upper & lower semi-ellipses, emitting
          //              glittering stardust trails while the center curve stretches beneath the upper star.
          const introActive = time < 2.45;
          const headSize = mobile ? 17 : 24;
          const ignite = introActive ? easeOutQuart(time / .24) : 1;
          const flarePeak = introActive ? easeOutQuart(time / .24) * (1 - smooth((time - .24) / .42)) : 0;
          const flight = introActive ? easeInOutCubic((time - .26) / 1.66) : 1;
          const lead = introActive ? flight + Math.max(0, time - 1.92) * 1.25 : 2;
          for (const s of stars) {
            const head = !s.field && s.u < .003;
            let trailP = 1;
            let uPos = s.u;
            let spreadScale = 1;
            let enterAlpha = 1;
            if (introActive) {
              if (head) {
                uPos = 1 - flight;
                enterAlpha = ignite;
              } else if (s.field) {
                const fLoc = clamp((time - (.46 + s.jitter * .68)) / 1.12);
                if (fLoc <= 0) continue;
                enterAlpha = smooth(fLoc);
              } else {
                const passThreshold = 1 - s.u;
                if (lead <= passThreshold) continue;
                trailP = clamp((lead - passThreshold) / .34);
                spreadScale = .10 + .90 * easeOutQuart(trailP);
                enterAlpha = smooth(trailP * 1.85);
              }
            }
            const angle = -.53 + s.arm*Math.PI - uPos*2.62 + .21*Math.sin(time*.23);
            const wave = Math.sin(time*.48+s.phase);
            const depth = 1 + s.scatter * spreadScale + .009 * wave;
            const hx = s.field ? s.x : cx + rx*Math.cos(angle)*depth;
            const hy = s.field ? s.y : cy + ry*(Math.sin(angle)*depth-.22*Math.cos(angle)+.035*Math.sin(3*angle+time*.32));
            applyScatter(s, hx, hy, head ? (introActive ? .12 : .28) : enterAlpha);
            const x = scattered.x, y = scattered.y, energy = scattered.e;
            const fade = fadeAt(x, y);
            const wakeSpark = (introActive && !s.field && !head && trailP < 1) ? .30 * Math.sin(trailP * Math.PI) : 0;
            const baseAlpha = fade * enterAlpha * Math.min(1,(head?1:s.a*(.96+wave*.17)*(s.field ? .84 : 1-s.u**4) + wakeSpark)+.36*energy) * (dark?1:.72);
            if (baseAlpha <= .015) continue;

            if (introActive && !s.field && !head && trailP < .85) {
              const streak = Math.sin(trailP * Math.PI) * (1 - smooth(trailP)) * (5 + 9 * s.r);
              if (streak > .7) {
                const tx = -rx * Math.sin(angle);
                const ty = ry * (Math.cos(angle) + .22 * Math.sin(angle));
                const norm = Math.hypot(tx, ty) || 1;
                ctx.globalAlpha = baseAlpha * .42;
                ctx.strokeStyle = 'rgb(' + colors[s.tone] + ')';
                ctx.lineWidth = Math.max(.65, s.r * .95);
                ctx.beginPath();
                ctx.moveTo(x, y);
                ctx.lineTo(x - tx / norm * streak, y - ty / norm * streak);
                ctx.stroke();
              }
            }
            ctx.globalAlpha = baseAlpha;
            if (head || s.r > 1.19) {
              // Soft luminous comet echo trail directly behind the two flying stars during flight.
              if (head && introActive && flight > .02 && flight < .99) {
                const speedVis = Math.sin(flight * Math.PI);
                for (let k = 1; k <= 4; k++) {
                  const uEcho = Math.min(1, uPos + k * .038);
                  const aEcho = -.53 + s.arm*Math.PI - uEcho*2.62 + .21*Math.sin(time*.23);
                  const ex = cx + rx * Math.cos(aEcho) + s.dx;
                  const ey = cy + ry * (Math.sin(aEcho) - .22 * Math.cos(aEcho) + .035 * Math.sin(3 * aEcho + time * .32)) + s.dy;
                  ctx.globalAlpha = baseAlpha * speedVis * (.42 - k * .085);
                  drawGlow(ex, ey, headSize * (.72 - k * .11), 1, false);
                }
                ctx.globalAlpha = baseAlpha;
              }
              const haloBoost = head && introActive
                ? (.36 + .64 * ignite) * (1 + .54 * flarePeak + .10 * Math.sin(flight * Math.PI))
                : 1;
              const rayBoost = head && introActive
                ? (.36 + .64 * ignite) * (1 + .84 * flarePeak + .12 * Math.sin(flight * Math.PI))
                : 1;
              if (head && introActive && flarePeak > .015) {
                const haloR = headSize * haloBoost;
                const rayR = headSize * rayBoost;
                ctx.drawImage(sprites[s.tone], x - haloR, y - haloR, haloR * 2, haloR * 2);
                const coreR = haloR * .58;
                ctx.globalAlpha = Math.min(1, baseAlpha * (.58 + .42 * flarePeak));
                ctx.drawImage(sprites[dark ? 2 : 0], x - coreR, y - coreR, coreR * 2, coreR * 2);
                ctx.globalAlpha = baseAlpha * flarePeak * (dark ? .48 : .36);
                ctx.fillStyle = dark ? 'rgb(' + colors[1] + ')' : 'rgb(' + colors[s.tone] + ')';
                for (let i = 0; i < 2; i++) {
                  const d = rayR * (i ? 1.04 : .056), b = rayR * (i ? .056 : 1.04);
                  ctx.beginPath();
                  ctx.moveTo(x - d, y); ctx.lineTo(x, y - b); ctx.lineTo(x + d, y); ctx.lineTo(x, y + b);
                  ctx.fill();
                }
                ctx.globalAlpha = Math.min(1, baseAlpha * (dark ? 1 + .25 * flarePeak : 1 + .38 * flarePeak));
                ctx.fillStyle = dark ? '#ffffff' : 'rgb(' + colors[s.tone] + ')';
                for (let i = 0; i < 2; i++) {
                  const d = rayR * (i ? .96 : .036), b = rayR * (i ? .036 : .96);
                  ctx.beginPath();
                  ctx.moveTo(x - d, y); ctx.lineTo(x, y - b); ctx.lineTo(x + d, y); ctx.lineTo(x, y + b);
                  ctx.fill();
                }
                ctx.globalAlpha = baseAlpha;
              } else {
                drawGlow(x, y, head ? headSize * haloBoost : s.r * (6.8 + energy * 3.4), s.tone, head || s.r > 1.485);
              }
            } else {
              ctx.fillStyle = 'rgb('+colors[s.tone]+')';
              const d = s.r * (2 + energy * .85) * (1 + wakeSpark * .5);
              ctx.fillRect(x-d/2,y-d/2,d,d);
            }
          }
        } else if (kind === 'learning') {
          // Storyboard 2 (fast-to-slow easeOutQuint):
          // 0.00..1.74s: outer 45-deg diamond particles sweep swiftly inward and decelerate gracefully
          //              toward both wings while center particles assemble the middle plane (z=0);
          // 1.66..2.84s: right as convergence settles, top & bottom planes glide UP/DOWN simultaneously.
          const condenseActive = time < 1.82;
          const settleGlow = Math.sin(clamp((time - 1.50) / .58) * Math.PI) * .16;
          hubs.length = 0;
          for (const s of stars) {
            const tier = 1 - s.layer;
            const delay = s.jitter * .16;
            const fadeInP = condenseActive ? smooth((time - delay) / .14) : 1;
            if (fadeInP <= .01) continue;
            const moveLoc = condenseActive ? clamp((time - delay) / 1.56) : 1;
            const condense = condenseActive ? easeOutPoise(moveLoc) : 1;
            const flow = (s.u + time * (.024 + .005 * tier)) % 1;
            const theta = (s.arm ? Math.PI : 0) + (flow - .5) * 2.55 - .42 + s.layer * .18;
            const wave = Math.sin(time * .50 + s.phase);
            const radialBand = (.82 + .13 * tier) * (1 + s.scatter * .38 + .012 * wave);
            const isoSkewY = -.20 * Math.cos(theta) + s.layer * .09;
            const tx = s.field ? s.x : cx + rx * .96 * Math.cos(theta) * radialBand;
            const ty = s.field ? s.y : cy + ry * .96 * (Math.sin(theta) * radialBand + isoSkewY);
            let hx = tx, hy = ty;
            if (condenseActive && !s.field) {
              const rem = 1 - condense;
              const swirl = rem * .36 * (s.arm ? 1 : -1);
              const dx0 = s.ox - cx, dy0 = s.oy - cy;
              const sx0 = cx + dx0 * Math.cos(swirl) - dy0 * Math.sin(swirl);
              const sy0 = cy + dx0 * Math.sin(swirl) + dy0 * Math.cos(swirl);
              hx = sx0 + (tx - sx0) * condense;
              hy = sy0 + (ty - sy0) * condense;
            }
            applyScatter(s, hx, hy, fadeInP);
            const x = scattered.x, y = scattered.y, energy = scattered.e;
            const fade = fadeAt(x, y);
            const edgeTaper = s.field ? .76 : Math.sin(flow * Math.PI) ** .55;
            const speed = condenseActive && !s.field ? (1 - moveLoc) ** 2.5 * smooth(moveLoc * 7.5) : 0;
            const poise = !s.field ? settleGlow : 0;
            const alpha = fade * fadeInP * Math.min(1, (s.a * (.92 + wave * .16) * edgeTaper + speed * .20 + poise + .36 * energy)) * (dark ? 1 : .80);
            if (alpha <= .015) continue;
            if (s.hub && fade > .22) hubs.push({x, y, fade});
            if (speed > .06) {
              const vx = tx - hx, vy = ty - hy;
              const vlen = Math.hypot(vx, vy) || 1;
              const streak = Math.min(vlen * .46, speed * (6.5 + 8.5 * s.r));
              if (streak > .8) {
                ctx.globalAlpha = alpha * .34 * speed;
                ctx.strokeStyle = 'rgb(' + colors[s.tone] + ')';
                ctx.lineWidth = Math.max(.6, s.r * .85);
                ctx.beginPath();
                ctx.moveTo(x, y);
                ctx.lineTo(x - vx / vlen * streak, y - vy / vlen * streak);
                ctx.stroke();
              }
            }
            ctx.globalAlpha = alpha;
            if (s.r > 1.13) {
              drawGlow(x, y, s.r * (6.3 + speed * 3.4 + poise * 4.5 + energy * 3.2), s.tone, s.r > 1.485);
            } else {
              drawDiamond(x, y, s.r * (1.52 + speed * .36 + poise * .45 + energy * .62), colors[s.tone]);
            }
          }
          const synGate = smooth((time - 1.58) / .70);
          if (synGate > .01) {
            const synBoost = 1 + .75 * Math.sin(clamp((time - 1.58) / 1.15) * Math.PI);
            const maxDist2 = (rx * .23) ** 2;
            ctx.lineWidth = .8;
            for (let i = 0; i < hubs.length; i++) {
              const a = hubs[i];
              let linked = 0;
              for (let j = i + 1; j < hubs.length && linked < 2; j++) {
                const b = hubs[j];
                const d2 = (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
                if (d2 > maxDist2 || d2 < 64) continue;
                linked++;
                const pulse = .34 + .22 * Math.sin(time * 1.35 + i * .9);
                const lineAlpha = synGate * synBoost * Math.min(a.fade, b.fade) * (1 - d2 / maxDist2) * .15 * pulse * (dark ? 1 : .85);
                if (lineAlpha <= .01) continue;
                ctx.globalAlpha = lineAlpha;
                ctx.strokeStyle = 'rgb(' + colors[1] + ')';
                ctx.beginPath();
                ctx.moveTo(a.x, a.y);
                ctx.lineTo(b.x, b.y);
                ctx.stroke();
              }
            }
          }
        } else if (kind === 'database') {
          // Elliptical streams share the vertical pitch of the storage layers.
          for (const s of stars) {
            const enter = smooth((time - s.u*.57 - (1-s.layer)*.26)/1.7);
            if (!enter) continue;
            const a = tau*s.u + time*(.115+s.layer*.018);
            const spread = 1 + s.scatter*.6 + (1-enter)*.42;
            const hx = s.field ? s.x : cx+rx*Math.cos(a)*spread*(1-.09*Math.abs(s.layer));
            const hy = s.field ? s.y : cy+ry*(s.layer*.49+Math.sin(a)*.36+s.scatter*.76);
            applyScatter(s,hx,hy,enter);
            const {x,y,e} = scattered;
            const depth = .76+.28*Math.sin(a);
            const pulse = Math.max(0,Math.cos(2*a-time*.95+s.layer*.62))**14;
            ctx.globalAlpha = clamp(enter*fadeAt(x,y)*s.a*(s.field ? .48 : depth+.34*pulse+e));
            if (s.r>1.11 || e>.21) {
              drawGlow(x,y,s.r*(5.1+4.2*pulse)+3*e,s.tone,s.r>1.465 && pulse>.56);
            } else {
              ctx.fillStyle = 'rgb('+colors[s.tone]+')';
              const d = s.r*(1.85+pulse);
              ctx.fillRect(x-d/2,y-d/2,d,d);
            }
          }
        } else {
          // Storyboard 3: Continuous expanding vortex from center (cx, cy) over 0..2.85s.
          // Particles bloom immediately from the center core and spiral outward in graceful elliptical turns,
          // arriving in orbit at the exact moment the central 3D trefoil finishes forming.
          const vortexActive = time < 2.90;
          for (const s of stars) {
            const baseAngle = s.u * tau + (s.arm ? -1 : 1) * time * (.092 + .024 * s.arm);
            const wave = Math.sin(time * .46 + s.phase);
            const radScale = (s.arm ? .78 : .96) * (1 + s.scatter * .52 + .009 * wave);
            const tiltY = s.arm ? .21 : -.22;
            const tx = s.field ? s.x : cx + rx * Math.cos(baseAngle) * radScale;
            const ty = s.field ? s.y : cy + ry * (Math.sin(baseAngle) * radScale + tiltY * Math.cos(baseAngle));

            let hx = tx, hy = ty, fadeInP = 1, swirlRem = 0;
            if (vortexActive) {
              const ux = (tx - cx) / (rx || 1);
              const uy = (ty - cy) / (ry || 1);
              const distNorm = clamp(Math.hypot(ux, uy) / 1.45);
              const delay = distNorm * .28 + s.jitter * .16;
              const loc = clamp((time + .04 - delay) / 2.40);
              if (loc <= 0) continue;
              const grow = 1 - (1 - loc) ** 3;
              swirlRem = 1 - grow;
              const rad = .03 + .97 * grow;
              const vortexTheta = swirlRem ** 1.32 * (3.0 * Math.PI);
              const cs = Math.cos(vortexTheta), sn = Math.sin(vortexTheta);
              hx = cx + (ux * cs - uy * sn) * rx * rad;
              hy = cy + (ux * sn + uy * cs) * ry * rad;
              fadeInP = smooth(loc * 2.4);
            }
            applyScatter(s, hx, hy, (s.prism ? .55 : 1) * fadeInP);
            const x = scattered.x, y = scattered.y, energy = scattered.e;
            const fade = fadeAt(x, y);
            const crescent = s.arm
              ? .32 + .68 * (.5 + .5 * Math.cos(baseAngle + .85)) ** 1.3
              : .32 + .68 * (.5 + .5 * Math.sin(baseAngle - .55)) ** 1.3;
            const azFade = s.field ? .78 : s.keypoint ? .92 : crescent;
            const alpha = fade * fadeInP * Math.min(1, s.a * (.94 + wave * .15) * azFade + .36 * energy) * (dark ? 1 : .78);
            if (alpha <= .015) continue;

            if (vortexActive && swirlRem > .08 && !s.field) {
              const streak = Math.sin(swirlRem * Math.PI) * (5 + 9 * s.r);
              if (streak > .7) {
                const vx = -(y - cy) * .85 + (x - cx) * .25;
                const vy = (x - cx) * .85 + (y - cy) * .25;
                const norm = Math.hypot(vx, vy) || 1;
                ctx.globalAlpha = alpha * .36;
                ctx.strokeStyle = 'rgb(' + colors[s.tone] + ')';
                ctx.lineWidth = Math.max(.65, s.r * .95);
                ctx.beginPath();
                ctx.moveTo(x, y);
                ctx.lineTo(x - vx / norm * streak, y - vy / norm * streak);
                ctx.stroke();
              }
            }

            ctx.globalAlpha = alpha;
            if (s.r > 1.15 || s.keypoint || s.prism) {
              const baseGlow = s.prism ? (mobile ? 13 : 17) : s.keypoint ? 7.4 : s.r * 6.4;
              drawGlow(x, y, baseGlow + energy * 3.2, s.keypoint ? 1 : s.tone, s.prism && swirlRem < .25);
              if (s.keypoint) {
                const kpLoc = clamp((time - (2.18 + s.kpGroup * .12)) / .64);
                if (kpLoc > 0) {
                  const arm = (4.6 + (1 - easeOutQuart(kpLoc)) * 4.4) * (.88 + s.r * .2);
                  const steadyVis = .19 + .07 * Math.sin(time * 1.1 + s.phase);
                  const lockFlash = Math.sin(kpLoc * Math.PI) * .62;
                  const reticleVis = smooth(kpLoc * 2.2) * steadyVis + lockFlash;
                  ctx.globalAlpha = alpha * Math.min(1, reticleVis);
                  drawReticle(x, y, arm, 1, 1);
                }
              }
            } else {
              ctx.fillStyle = 'rgb('+colors[s.tone]+')';
              const d = s.r * (2 + energy * .85);
              ctx.fillRect(x-d/2,y-d/2,d,d);
            }
          }
        }
        ctx.globalAlpha = 1;
      };
    };
  }

  function animateSubject(canvas) {
    const skyCanvas = document.querySelector('.constellation');
    const prepareSky = starField(skyCanvas);
    let sky;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const print = matchMedia('print');
    const button = document.createElement('button');
    button.className = 'motion-toggle';
    button.type = 'button';
    canvas.after(button);
    const settledTime = 6;
    let draw, frame, previous, elapsed = 0, visible = false, paused = false;

    function renderAt(t) {
      draw?.(t);
      sky?.(t);
    }
    function tick(now) {
      const dt = previous == null ? 0 : now - previous;
      if (!dt || dt >= (canvas.width < 440 ? 31 : 15)) {
        elapsed += Math.min(60, dt) / 1000;
        previous = now;
        renderAt(elapsed);
      }
      frame = requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(frame);
      previous = null;
      const staticMode = reduced.matches || print.matches;
      button.hidden = staticMode || !draw;
      button.classList.toggle('paused', paused);
      button.title = (paused ? '播放' : '暂停') + (skyCanvas ? '插图与星光动画' : '插图动画');
      button.setAttribute('aria-label',button.title);
      if (staticMode && draw) renderAt(Math.max(elapsed, settledTime));
      else if (visible && !document.hidden && !paused && !button.hidden) frame = requestAnimationFrame(tick);
    }
    function setup() {
      draw = subject(canvas);
      sky = prepareSky?.();
      renderAt((reduced.matches || print.matches) ? Math.max(elapsed, settledTime) : elapsed);
      sync();
    }
    button.addEventListener('click', () => { paused = !paused; sync(); });
    const dimensions = new ResizeObserver(setup);
    dimensions.observe(canvas);
    if (skyCanvas) dimensions.observe(skyCanvas);
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(canvas);
    document.addEventListener('review-theme',setup);
    document.addEventListener('visibilitychange',sync);
    reduced.addEventListener('change',sync);
    print.addEventListener('change',sync);
    return button;
  }

  function field(canvas, button) {
    // One coordinate system for the hero, gutters and spaces between courses.
    const region = canvas.parentElement;
    const mast = region.querySelector('.mast');
    const title = region.querySelector('.catalog h2');
    const pad = 48;
    let cards = [], footerLabels = [];
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const fine = matchMedia('(pointer: fine)');
    const aim = {x:0, y:0, power:0};
    const cursor = {x:0, y:0, power:0};
    let ctx, w, h, heroH, titleX, titleY, particles, sky, palette;
    let visible = true, frame, last = 0, time = 0;
    let driftX = 0, driftY = 0, lastPointer = null;
    const mobile = () => w < 700;
    const canAnimate = () => visible && !document.hidden && !reduced.matches && fine.matches && !mobile() && !button?.classList.contains('paused');
    const clamp = value => Math.min(1,Math.max(0,value));
    const mix = (a,b,t) => a+(b-a)*t;

    // Precompute colour ramps. Neighbours share a changing hue, not a random tint.
    function setColours() {
      const dark = document.documentElement.dataset.theme === 'dark';
      const colours = dark ? ['#5599ff','#59cdff','#787eff','#ad9aff'] : ['#1666e0','#2492ff','#414ee0','#865fea'];
      sky = ctx.createLinearGradient(0,0,w,0);
      [0,.32,.62,1].forEach((stop,i)=>sky.addColorStop(stop,colours[i]));
      const stops = dark
        ? [[95,183,255],[118,150,255],[140,128,255],[208,122,255],[255,106,145],[255,138,75],[255,202,85]]
        : [[33,129,255],[37,92,255],[69,68,234],[164,41,198],[240,36,100],[255,83,24],[255,166,9]];
      palette = Array.from({length:181},(_,i)=>{
        const t = i/30;
        const k = Math.min(stops.length-2,Math.floor(t));
        const rgb = stops[k].map((v,j)=>Math.round(mix(v,stops[k+1][j],t-k)));
        return 'rgb('+rgb.join(',')+')';
      });
    }

    function resize() {
      w = region.clientWidth;
      h = region.clientHeight;
      heroH = mast.clientHeight;
      if (!w || !h || !heroH) return;
      const bounds = region.getBoundingClientRect();
      const label = title.getBoundingClientRect();
      titleX = label.left-bounds.left+label.width*.5;
      titleY = label.top-bounds.top+label.height*.5;
      ctx = prepare(canvas,w,h);
      setColours();
      const random = generator(427);
      // Leave a margin for rounded corners and the card's hover lift.
      cards = Array.from(region.querySelectorAll('.course-tile'),card=>{
        const rect = card.getBoundingClientRect();
        return {left:rect.left-bounds.left+38, right:rect.right-bounds.left-38,
          top:rect.top-bounds.top+22, bottom:rect.bottom-bounds.top-22};
      });
      // Leave the footer transparent. Fade particles only near the labels.
      footerLabels = Array.from(region.querySelectorAll('.footer > *'),node=>{
        const r = node.getBoundingClientRect();
        return {x:r.left-bounds.left+r.width/2, y:r.top-bounds.top+r.height/2, half:r.width/2};
      });
      // Seed the overflow area too, or the first long sweep leaves an empty strip.
      const spacing = mobile() ? 29 : Math.max(33,Math.sqrt(w*h/2400));
      const cols = Math.ceil((w+2*pad)/spacing);
      const rows = Math.ceil((h+2*pad)/spacing);
      particles = Array.from({length:cols*rows},(_,i)=>({
        x:(i%cols+.06+.88*random())*(w+2*pad)/cols-pad,
        y:(Math.floor(i/cols)+.06+.88*random())*(h+2*pad)/rows-pad,
        depth:.45+.55*random(),
        phase:random()*tau
      }));
      paint(0);
    }

    function drawWave(power) {
      const small = mobile();
      const px = cursor.x/w, py = clamp(cursor.y/heroH);
      const count = small ? 35 : 66;
      ctx.strokeStyle = sky;
      for (let i=0;i<count;i++) {
        const v = i/(count-1)-.5;
        ctx.beginPath();
        ctx.globalAlpha = (.085+.31*(1-Math.abs(v)*1.7))*(small ? .68 : 1);
        ctx.lineWidth = i%9===0 ? 1.2 : .65;
        for (let x=-4;x<=w+7;x+=small ? 5 : 7) {
          const u = x/w;
          const middle = Math.exp(-(((u-.5)/.235)**2));
          const motion = power*(.25+.75*Math.exp(-(((u-px)/.39)**2)));
          const wave = Math.sin(u*9.1-2.75+v*3.6 + Math.sin(time*.21)*.34 - motion*.8);
          const fold = Math.sin(12.6*u+v*2.5-time*.135-motion*.62);
          const base = small ? .77+.12*middle : .62+.26*middle;
          const lift = motion*((py-.58)*.24-.058+v*.074);
          const y = base + ((.138*wave+.054*fold+v*.245)*(small ? .66 : 1)+lift)*(1-middle*.69);
          ctx.lineTo(x,heroH*y);
        }
        ctx.stroke();
      }
    }

    function paint(dt) {
      if (!ctx || !w || !h) return;
      ctx.clearRect(0,0,w,h);
      const small = mobile();
      const power = cursor.power;
      ctx.lineCap = 'round';
      drawWave(power*clamp(1-(cursor.y-heroH)/150));

      const radius = Math.min(680,Math.max(330,w*.39));
      const cx = mix(w*.5,cursor.x,power);
      const cy = mix(heroH*.64,cursor.y,power);
      const spanX = w+2*pad, spanY = h+2*pad;
      const dx = (3+driftX)*dt, dy = (-1+driftY)*dt;
      for (const p of particles) {
        // Common translation plus a slow layer of independent parallax.
        p.x = (p.x+dx+spanX+pad)%spanX-pad;
        p.y = (p.y+dy+spanY+pad)%spanY-pad;
        const ox = p.x+Math.cos(time*.79+p.phase)*19*p.depth-cx;
        const oy = p.y+Math.sin(time*.72+p.phase)*19*p.depth-cy;
        const distance = Math.hypot(ox,oy);
        const r = distance/radius;
        const ripple = Math.sin(r*7-time*1.8);
        const focus = Math.exp(-1.75*r*r);
        const push = (32+13*ripple)*focus*power;
        const x = cx+ox+ox*push/(distance+38);
        const y = cy+oy+oy*push/(distance+38);
        if (x<-10 || x>w+10 || y<-10 || y>h+10) continue;
        if (y>heroH && cards.some(c=>x>c.left && x<c.right && y>c.top && y<c.bottom)) continue;

        // Short outward-facing strokes taper to points near the focus and far away.
        const reach = clamp(r*4)*Math.exp(-1.65*(r-.46)**2);
        const light = mix(.59+.23*reach,.38+.62*reach,power);
        const pulse = .77+.23*Math.sin(p.phase+time*1.35-r*5);
        const size = light*pulse*p.depth;
        const axis = Math.atan2(oy,ox)+.095*ripple;
        const half = (small ? 2.2 : 3.95)*size*size;
        const sx = Math.cos(axis)*half, sy = Math.sin(axis)*half;
        const hue = .42+.32*Math.sin(x/285+y/390-time*1.18)
          +.23*Math.sin(y/205-x/325-time*1.62);
        const cover = clamp(Math.max(
          (Math.abs(x-w*.5)-Math.min(185,w*.31))/135,
          (Math.abs(y-heroH*.45)-heroH*.18)/(heroH*.23)
        ));
        const label = Math.min(1,Math.hypot((x-titleX)/108,(y-titleY)/40));
        let edge = clamp(Math.min(y/44,(h-y)/22));
        if (y > h-150) {
          for (const item of footerLabels) {
            const dx = Math.max(0,Math.abs(x-item.x)-item.half);
            const dy = Math.max(0,Math.abs(y-item.y)-10);
            edge *= .08+.92*clamp(Math.hypot(dx,dy)/24);
          }
        }
        ctx.globalAlpha = (.18+.82*clamp(size*1.6))*edge*(.055+.945*cover*cover*(3-2*cover))*(.10+.90*label**3);
        ctx.strokeStyle = palette[Math.round(clamp(hue)*180)];
        ctx.lineWidth = .52+1.89*size;
        ctx.beginPath();
        ctx.moveTo(x-sx,y-sy);
        ctx.lineTo(x+sx,y+sy);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    function tick(now) {
      if (!canAnimate()) { sync(); return; }
      const elapsed = now-last;
      if (elapsed >= (aim.power || cursor.power>.02 ? 15 : 32)) {
        const dt = Math.min(elapsed,50)/1000;
        last = now;
        time += dt;
        const follow = 1-Math.exp(-dt/.14);
        const vx = (aim.x-cursor.x)*follow;
        const vy = (aim.y-cursor.y)*follow;
        cursor.x += vx;
        cursor.y += vy;
        // Carry the field along a sweep without snapping on reversal.
        const decay = Math.exp(-dt/.31);
        driftX = driftX*decay + vx*.22;
        driftY = driftY*decay + vy*.22;
        cursor.power += (aim.power-cursor.power)*(1-Math.exp(-dt/(aim.power ? .19 : .68)));
        paint(dt);
      }
      frame = requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(frame);
      if (canAnimate()) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      } else {
        aim.power = cursor.power = 0;
        driftX = driftY = 0;
        lastPointer = null;
        if (visible && !document.hidden) paint(0);
      }
    }
    function track(e) {
      if (!canAnimate() || !fine.matches || e.pointerType==='touch') return;
      const bounds = region.getBoundingClientRect();
      aim.x = e.clientX-bounds.left;
      aim.y = e.clientY-bounds.top;
      if (cursor.power<.02) { cursor.x=aim.x; cursor.y=aim.y; }
      aim.power = 1;
      lastPointer = {clientX:e.clientX,clientY:e.clientY};
    }
    function release() {
      aim.power = 0;
      lastPointer = null;
    }
    region.addEventListener('pointermove',track,{passive:true});
    region.addEventListener('pointerleave',release);
    region.addEventListener('pointercancel',release);
    window.addEventListener('blur',release);
    window.addEventListener('scroll',()=>{if (lastPointer) track(lastPointer);},{passive:true});
    const resizeObserver = new ResizeObserver(()=>{resize();sync()});
    resizeObserver.observe(region);
    resizeObserver.observe(mast);
    new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()}).observe(region);
    document.addEventListener('visibilitychange',sync);
    document.addEventListener('review-theme',()=>{
      if (ctx) { setColours(); paint(0); }
    });
    reduced.addEventListener('change',sync);
    fine.addEventListener('change',sync);
    button?.addEventListener('click',sync);
  }

  document.addEventListener('DOMContentLoaded',()=>{
    const homeMotion = document.getElementById('homeMotion');
    if (homeMotion) animateTiles(document.querySelectorAll('.course-tile [data-art]'),homeMotion);
    // Move just the illustration. Its text, grid and controls stay fixed.
    const intro = document.querySelector('.course-intro');
    const art = intro?.querySelector('[data-art]');
    if (art) {
      const toggle = animateSubject(art);
      const enabled = matchMedia('(min-width:980px) and (pointer:fine) and (prefers-reduced-motion:no-preference)');
      const reset = () => {
        art.style.removeProperty('--pan-x');
        art.style.removeProperty('--pan-y');
      };
      intro.addEventListener('pointermove', event => {
        if (!enabled.matches || event.pointerType === 'touch' || toggle.classList.contains('paused')) return;
        const box = intro.getBoundingClientRect();
        art.style.setProperty('--pan-x', ((event.clientX-box.left)/box.width-.5)*24 + 'px');
        art.style.setProperty('--pan-y', ((event.clientY-box.top)/box.height-.5)*14 + 'px');
      });
      toggle.addEventListener('click', reset);
      intro.addEventListener('pointerleave', reset);
      enabled.addEventListener('change', reset);
    }
    const canvas=document.getElementById('field');
    if (canvas) field(canvas,homeMotion);
  });
})();
