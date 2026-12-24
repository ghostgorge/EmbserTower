// 后处理：泛光 + 景深（移轴）+ 分级调色 + 暗角。全部手写，手机上可逐级关掉。
import * as THREE from 'three';
const VS = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }';
const mat = (fs, uniforms) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'precision highp float; varying vec2 u;\n' + fs, uniforms, depthTest: false, depthWrite: false });
export class Post {
  constructor(r) {
    this.r = r; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)).setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)));
    this.quad.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.quad);
    this.bright = mat('uniform sampler2D t; uniform float th; void main(){ vec3 c=min(texture2D(t,u).rgb,vec3(8.)); float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(th,th+.7,l),1.); }', { t: { value: null }, th: { value: .85 } });
    this.copy = mat('uniform sampler2D t; void main(){ gl_FragColor=vec4(min(texture2D(t,u).rgb,vec3(6.)),1.); }', { t: { value: null } });
    this.blur = mat('uniform sampler2D t; uniform vec2 d; void main(){ vec3 c=texture2D(t,u).rgb*.227; c+=(texture2D(t,u+d*1.385).rgb+texture2D(t,u-d*1.385).rgb)*.316; c+=(texture2D(t,u+d*3.231).rgb+texture2D(t,u-d*3.231).rgb)*.0703; gl_FragColor=vec4(c,1.); }', { t: { value: null }, d: { value: new THREE.Vector2() } });
    this.comp = mat(`uniform sampler2D t,b1,b2,df,dp; uniform float near,far,fz,range,bloom,dofk,vig,time,sat,fade,flash; uniform vec3 lift,tint,flashC;
      float lin(float d){ float z=d*2.-1.; return 2.*near*far/(far+near-z*(far-near)); }
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      void main(){ vec3 c=texture2D(t,u).rgb;
        if(dofk>0.){ float z=lin(texture2D(dp,u).r); float k=smoothstep(range,range*2.4,abs(z-fz)); k=max(k,smoothstep(.3,.56,abs(u.y-.5))*.95)*dofk; c=mix(c,texture2D(df,u).rgb,clamp(k,0.,1.)); }
        c+=(texture2D(b1,u).rgb*.55+texture2D(b2,u).rgb*.75)*bloom;
        c=aces(c*1.08); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,sat); c=c*tint+lift*(1.-c)*(1.-l);
        vec2 q=u-.5; c*=1.-vig*smoothstep(.25,.95,length(q*vec2(1.05,1.15))); 
        c+=(fract(sin(dot(u*917.+time,vec2(12.98,78.23)))*43758.5)-.5)*.007;
        c=mix(c,flashC,flash); c*=fade; gl_FragColor=vec4(pow(max(c,0.),vec3(1./2.2)),1.); }`,
      { t: { value: null }, b1: { value: null }, b2: { value: null }, df: { value: null }, dp: { value: null }, near: { value: .1 }, far: { value: 200 }, fz: { value: 20 }, range: { value: 5 }, bloom: { value: 1 }, dofk: { value: 1 }, vig: { value: .55 }, time: { value: 0 }, sat: { value: 1.12 }, fade: { value: 1 }, flash: { value: 0 }, flashC: { value: new THREE.Color(1, 1, 1) }, lift: { value: new THREE.Color(.02, .015, .05) }, tint: { value: new THREE.Color(1, 1, 1) } });
  }
  // 有的安卓驱动上「多重采样 + 半浮点 + 深度贴图」不报错，但只剩天空。先画一近一远两块色板，看近的有没有被盖住
  msaaOK() {
    if (this.ms !== undefined) return this.ms; const r = this.r, t = new THREE.WebGLRenderTarget(32, 32, { type: THREE.HalfFloatType, depthBuffer: true, samples: 4 }), s = new THREE.Scene(), c = new THREE.PerspectiveCamera(40, 1, 1, 160), g = new THREE.PlaneGeometry(200, 200), px = new Uint16Array(4); t.depthTexture = new THREE.DepthTexture(32, 32); t.depthTexture.type = THREE.UnsignedIntType;
    const add = (color, z, o) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, ...o })); m.position.z = z; s.add(m); return m; }, near = add('#ff0000', -40), far = add('#0000ff', -90, { depthWrite: false }); far.renderOrder = 1;
    r.setRenderTarget(t); r.clear(); r.render(s, c); r.readRenderTargetPixels(t, 16, 16, 1, 1, px); r.setRenderTarget(null); this.ms = px[0] > 0x3800 && px[2] < 0x3000; // 0x3800 = 0.5
    t.depthTexture.dispose(); t.dispose(); g.dispose(); near.material.dispose(); far.material.dispose(); return this.ms;
  }
  size(w, h, q) {
    this.free(); this.q = q; const T = THREE.HalfFloatType, rt = (a, b, o) => new THREE.WebGLRenderTarget(Math.max(2, a | 0), Math.max(2, b | 0), { type: T, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o });
    this.main = rt(w, h, { depthBuffer: true, samples: q > 1 && this.msaaOK() ? 4 : 0 }); this.main.depthTexture = new THREE.DepthTexture(Math.max(2, w | 0), Math.max(2, h | 0)); this.main.depthTexture.type = THREE.UnsignedIntType;
    this.a = rt(w / 4, h / 4); this.b = rt(w / 4, h / 4); this.c = rt(w / 10, h / 10); this.d = rt(w / 10, h / 10); if (q > 0) { this.e = rt(w / 2, h / 2); this.f = rt(w / 2, h / 2); }
  }
  free() { for (const k of ['main', 'a', 'b', 'c', 'd', 'e', 'f']) if (this[k]) { this[k].depthTexture?.dispose(); this[k].dispose(); this[k] = null; } }
  pass(m, to) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.sc, this.cam); }
  blurIt(a, b, k = 1) { const B = this.blur.uniforms; B.t.value = a.texture; B.d.value.set(k / a.width, 0); this.pass(this.blur, b); B.t.value = b.texture; B.d.value.set(0, k / a.height); this.pass(this.blur, a); }
  render(scene, cam, U) {
    const r = this.r, C = this.comp.uniforms; r.setRenderTarget(this.main); r.clear(); r.render(scene, cam);
    this.bright.uniforms.t.value = this.main.texture; this.pass(this.bright, this.a); this.blurIt(this.a, this.b);
    this.copy.uniforms.t.value = this.a.texture; this.pass(this.copy, this.c); this.blurIt(this.c, this.d); this.blurIt(this.c, this.d, 1.8);
    if (this.q > 0) { this.copy.uniforms.t.value = this.main.texture; this.pass(this.copy, this.e); this.blurIt(this.e, this.f, 1.2); this.blurIt(this.e, this.f, 2); C.df.value = this.e.texture; }
    C.t.value = this.main.texture; C.b1.value = this.a.texture; C.b2.value = this.c.texture; C.dp.value = this.main.depthTexture; C.near.value = cam.near; C.far.value = cam.far; C.dofk.value = this.q > 0 ? U.dof ?? 1 : 0; C.fz.value = U.fz; C.range.value = U.range; C.time.value = U.time % 10; C.bloom.value = U.bloom ?? 1; C.fade.value = U.fade ?? 1; C.flash.value = U.flash || 0; C.sat.value = U.sat ?? 1.12;
    this.pass(this.comp, null);
  }
}
