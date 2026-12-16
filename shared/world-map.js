/*
 * The Cove world map: simplified, hand-tuned outlines of the continents (longitude, latitude)
 * and where each character is. Drawn as a soft, illustrated map, not an atlas.
 *
 *   CoveWorld.draw(svgElement)            -> draws the land
 *   CoveWorld.project(lon, lat)           -> {x, y} in the 1000 x 440 map
 *   CoveWorld.places                       -> the characters' places (see below)
 */
(function (global) {
  "use strict";

  const W = 1000, H = 440, TOP = 80, SPAN = 130; // latitudes 80°N to 50°S
  const project = (lon, lat) => ({ x: (lon + 180) / 360 * W, y: (TOP - lat) / SPAN * H });

  const LAND = {
    northAmerica: [[-168,65.6],[-164.5,64.5],[-165,62.5],[-162,60],[-158,58.5],[-163,55],[-158,56.5],[-154,57.5],[-151.5,59.5],[-146,61],[-141,60],[-137.5,59],[-134,58],[-130,54.5],[-127,50.5],[-123,49],[-124.7,48.4],[-124,46],[-124.2,40.4],[-122.5,37.8],[-120.6,34.6],[-117.2,32.7],[-116.6,31.7],[-114.2,28.5],[-112.2,26],[-109.9,22.9],[-112.8,27],[-114.7,31.8],[-112.5,29.8],[-108.5,25.5],[-105.7,22.5],[-105.5,20],[-100,17.2],[-95,16],[-91.5,14],[-87.5,13],[-85.7,10],[-83,8.2],[-80,7.5],[-77.5,8.5],[-79.5,9.3],[-81.5,9],[-83.5,11],[-84,15.8],[-88,16],[-87,21.5],[-90.5,21],[-91,18.8],[-94.5,18.2],[-96,19],[-97.5,22.5],[-97.3,27.5],[-94,29.5],[-89,30.3],[-84,30],[-82.8,28],[-81.5,25.5],[-80,25.2],[-80.5,28],[-81,31.5],[-78,33.8],[-75.5,35.2],[-76,37],[-74,40.5],[-70,42],[-66,44.5],[-59,47.5],[-56,51.5],[-61,56],[-65,60],[-72,61.5],[-77,62],[-78,58],[-79,52],[-82,55],[-92,57],[-94,59],[-90,63],[-82,66],[-85,69.5],[-94,71.5],[-100,68],[-115,68.5],[-128,70],[-141,69.6],[-156,71.3],[-162,70]],
    baffin: [[-61.5,66.5],[-66,62],[-72,63],[-78,64.5],[-74,68],[-80,70],[-88,70],[-90,72.5],[-80,73.8],[-72,71.5],[-67,69.5],[-63,67.5]],
    victoria: [[-118,69],[-110,68.5],[-101,68.8],[-101,70.5],[-108,73],[-118,73],[-125,72],[-120,70.5]],
    greenland: [[-73,78],[-60,82],[-30,83],[-20,81.5],[-18,77],[-21,72.5],[-22,70],[-27,68.5],[-34,66],[-40,65],[-43,60],[-48,61],[-52,64.5],[-54,68],[-55,71],[-60,75.5],[-68,76.5]],
    southAmerica: [[-77,8.7],[-75.5,10.5],[-72,11.8],[-70,12.2],[-64,10.7],[-61,10.5],[-60,8.5],[-57,6],[-52.5,5],[-51,4],[-50,1.8],[-48.5,-1],[-44.5,-2.5],[-40,-2.8],[-35.2,-5.5],[-34.9,-8],[-37,-11],[-39,-15],[-39.5,-19],[-41,-22],[-44.5,-23.3],[-48.5,-26],[-48.8,-28.5],[-51,-31],[-53.5,-34],[-58.4,-34.6],[-57,-36.5],[-58,-38.5],[-62.3,-38.8],[-62.5,-41],[-65,-42],[-63.8,-42.8],[-65.3,-45],[-67.5,-46.5],[-66,-48],[-68.3,-50.2],[-69,-52.3],[-67.5,-55],[-70,-55],[-74,-52.5],[-75.5,-48],[-74,-44],[-73.5,-41],[-73.2,-37],[-71.6,-33],[-71.4,-28],[-70.4,-23.5],[-70.2,-18.5],[-75,-15.5],[-76.3,-13.5],[-79.5,-7.5],[-81.2,-5],[-80,-2.5],[-80.5,-0.5],[-79.8,1.2],[-78.8,1.8],[-77.3,4],[-77.4,6.5],[-77.9,7.5]],
    eurasia: [[-9,37],[-8.9,38.7],[-9.5,40],[-8.8,42],[-9.3,43.2],[-8,43.7],[-4,43.4],[-1.8,43.4],[-1.2,46],[-2.3,47.2],[-4.6,48],[-1.8,48.7],[-1.4,49.7],[0.1,49.5],[1.6,50.9],[3,51.3],[4.5,52],[5,53.3],[7,53.5],[8.5,53.8],[8.6,55.5],[8.1,56.9],[10.4,57.6],[10.6,55],[12,54.3],[14,54],[18.5,54.6],[21,56],[21.5,57.5],[24,57.4],[23.5,59.3],[29,60.2],[25,60.3],[21.5,60.8],[21.5,63],[25,65],[25.3,65.8],[22,65.8],[17.5,62.5],[17,61],[18.6,59.8],[16.5,57],[14.2,55.4],[12.6,56],[11,58.8],[8,58],[5.5,58.8],[5,61],[5.2,62.5],[8,63.5],[12,65.5],[14.5,68],[18,69.8],[23,70.6],[28,71],[31,70],[33,69.3],[40,67.8],[44,66.5],[44,68.5],[53,68.5],[58,68.7],[60,69.8],[66.5,70.8],[69,73],[80,73],[87,75],[100,77],[105,77.7],[113,73.7],[120,73],[130,71],[140,72.5],[150,71.5],[160,70],[170,70],[180,68.5],[180,65],[179,62.5],[173,61],[166,59.8],[163.5,57.8],[162,54.8],[158.5,52.8],[156.7,51],[155.5,55],[156.5,57.8],[160,61],[154,59.3],[150,59.5],[143,59.3],[137.5,54],[141.3,53],[140.5,48.5],[138,46],[135,43.3],[132,43],[129.7,41],[129.4,37],[128.7,35.2],[126.5,34.5],[126.2,36.8],[126.5,37.7],[124.7,39.8],[121.5,39],[121.6,40.9],[119.5,39.9],[117.8,38.9],[118.8,37.5],[122.5,37.4],[120.3,36],[119.3,35],[120.9,32.5],[121.9,30.9],[122,29.5],[120.5,27],[119.5,25.4],[117,23.6],[114.2,22.3],[110.5,21],[108,21.5],[106.5,20.2],[105.8,19],[106.7,17.5],[108.8,15.3],[109.3,12.8],[109,11.4],[106.8,10.4],[105,8.6],[104.8,10.2],[103,11],[100.2,13.5],[99.2,10.5],[100.3,7.5],[103.5,1.4],[101,3],[98.4,7.9],[98.5,10],[98.6,13],[97.7,16.5],[94.5,16],[94.3,18.8],[92.3,20.7],[91.8,22.4],[90.5,22],[88.8,21.6],[87,21.4],[85,19.5],[82.3,16.5],[80.2,13],[79.8,10.3],[77.5,8],[76.2,9.9],[74.8,12.8],[73.4,16],[72.8,19],[72.6,21.4],[70.2,20.8],[68.9,22.4],[67.2,24.8],[66.6,25.4],[61.6,25.2],[57.3,25.8],[54,26.7],[50.5,29.6],[48.5,30],[49.5,27],[50.8,25],[51.6,24.2],[54.5,24.3],[56.2,25.6],[56.5,24],[58.7,23.5],[59.8,22.4],[58.5,20.4],[57.7,19],[55.3,17.4],[52.2,15.8],[48.7,14],[45,12.8],[43.4,12.7],[42.6,15.5],[40.8,19.5],[39,21.6],[37.2,24.8],[35.2,28],[34.9,29.5],[34.5,31.5],[35,33],[35.9,35.4],[36.2,36.7],[34,36.3],[31,36.8],[29,36.6],[27.3,37],[26.3,38.5],[26.5,40.2],[26,40.8],[23.8,40.6],[22.8,39.5],[23,38],[22.3,36.5],[21.7,37],[21.1,38.3],[20.2,39.6],[19.4,41.8],[16,43.5],[13.8,45.6],[12.3,45.3],[12.4,44],[13.6,43.5],[16,41.4],[18.5,40.1],[17,39],[16.6,38],[15.7,38],[15.6,40.1],[14.3,40.8],[12.5,41.8],[10.6,42.9],[10.1,44],[8.5,44.4],[7,43.6],[4.6,43.4],[3.2,43],[3.2,41.9],[1,41],[-0.3,39.4],[0.2,38.7],[-0.7,37.6],[-2.1,36.7],[-4.4,36.7],[-5.6,36],[-6.3,36.8],[-7.4,37.2]],
    africa: [[-5.9,35.8],[-2,35.1],[1,36.5],[3,36.8],[8.5,36.9],[10.2,37.2],[11,36.8],[10,33.8],[11.2,33.2],[15.3,32.3],[17.5,30.7],[20,32.2],[22,32.9],[25,31.7],[29,30.9],[31,31.5],[32.3,31.3],[34.2,31.3],[34.9,29.5],[33.5,27.8],[34.5,26],[35.6,23.9],[37.2,21],[38.6,18],[39.7,15.5],[41.6,13.5],[43.1,11.6],[44.6,10.4],[47,11.1],[51.2,11.8],[51,10.4],[49.8,6.8],[48,4.2],[45.5,2],[42.5,-1],[40.2,-3],[39.3,-5],[39.6,-7.5],[40.4,-10.5],[40.6,-15],[36.8,-18],[35.4,-21.5],[35.4,-24],[32.9,-26.2],[32.5,-28.6],[30.9,-30.5],[28,-33],[25.6,-34],[22.5,-34],[20,-34.8],[18.4,-34],[18.3,-32],[17.3,-29],[15,-26.7],[14.5,-22.8],[12.1,-18.5],[11.8,-15.8],[12.6,-13],[13.6,-11],[12.3,-6],[11.8,-3.5],[9.3,-0.5],[9.6,2.6],[9.7,4],[8.6,4.5],[6.5,4.3],[5,5.6],[3.4,6.4],[1.3,6.1],[-2,4.8],[-4,5.2],[-7.5,4.4],[-9.3,5.5],[-11.5,7],[-13.2,8.6],[-15,10.9],[-16.7,12.4],[-17.5,14.7],[-16.5,16.2],[-16.2,19.5],[-17,21],[-14.8,25],[-13.2,27.6],[-9.8,29.8],[-9.8,31.5],[-8.5,33.3],[-6.8,34.1]],
    australia: [[113.5,-22],[114,-26.5],[115,-30],[115.7,-33.5],[117.9,-35],[121.5,-33.8],[124,-33],[126,-32.3],[129,-31.6],[131.5,-31.5],[134,-32.8],[135.6,-34.8],[137.5,-33],[138.5,-34.8],[139.6,-37.2],[140.8,-38],[143.5,-38.8],[146.3,-39],[147.9,-37.9],[149.9,-37.5],[150.2,-35.7],[151.2,-33.9],[152.9,-31.5],[153.6,-28.2],[153,-25.3],[150.8,-22.6],[149.5,-21],[146.2,-18.9],[145.4,-16],[145.3,-14.8],[143.6,-14],[142.5,-10.7],[141.6,-13],[141.5,-16.5],[140.6,-17.5],[139,-17],[137.8,-15.8],[135.8,-15],[136.7,-12.3],[135,-12.2],[132.6,-11.5],[131,-12.2],[129.5,-14.9],[128,-14.8],[126.5,-13.9],[125,-15.3],[123.5,-16.5],[122.2,-18],[121,-19.5],[118.8,-20.3],[116.7,-20.6],[114.5,-21.8]],
    tasmania: [[144.6,-40.7],[148.3,-40.9],[148.2,-42.2],[147,-43.6],[145.5,-42.8]],
    nzNorth: [[172.7,-34.4],[174.5,-36.2],[175.9,-37.3],[178.5,-37.7],[177.9,-39.2],[176.9,-39.6],[175.2,-41.6],[174.6,-41.2],[174.4,-39.9],[173.8,-39.2],[174.6,-38.2],[174.2,-36.9]],
    nzSouth: [[172.7,-40.5],[174.3,-41.3],[173.2,-43],[171.3,-44.3],[170.6,-45.9],[169,-46.6],[166.5,-46.1],[166.7,-45],[168.3,-44],[170.6,-42.9],[172,-41.5]],
    britain: [[-5.7,50.1],[-3.5,50.4],[1.4,51.2],[1.7,52.7],[0.3,53.4],[-0.1,54.5],[-1.6,55.6],[-2.1,57.1],[-1.8,57.6],[-3.3,58.6],[-5,58.6],[-6.2,57.5],[-5.6,56.3],[-4.9,55],[-3.4,54.3],[-3,53.4],[-4.6,53.3],[-4.1,52.6],[-5.3,51.8],[-3.4,51.4],[-4.5,51.2]],
    ireland: [[-6,52.1],[-6.1,53.5],[-5.6,54.5],[-7.3,55.3],[-8.3,55.2],[-10,54.2],[-9.7,53],[-10.3,52],[-9.2,51.5],[-7.6,51.9]],
    iceland: [[-22,64],[-24,65.5],[-22.5,66.4],[-18.5,66.2],[-14.5,66.2],[-13.6,65],[-15,64.3],[-18.5,63.4],[-20.5,63.7]],
    japan: [[129.6,33.3],[130.9,34],[133.5,35.5],[135.8,35.6],[136.8,37.2],[138.5,37.7],[139.8,39.4],[140,40.6],[140.2,41.8],[140,43.2],[141.6,45.4],[143.5,44.2],[145.3,43.3],[143.3,42],[141.5,40.5],[142,39],[140.9,37],[140.7,35.7],[139.8,35],[138.8,34.6],[137,34.6],[135.8,33.5],[133.5,33.4],[132,32.8],[131.6,31.4],[130.4,31.2]],
    sriLanka: [[79.9,6.2],[81.8,7.5],[81.3,8.6],[80.1,9.8],[79.7,8]],
    sumatra: [[95.3,5.6],[97.5,5.2],[100.3,2.5],[103.6,-1],[106,-3],[105.8,-5.8],[104.6,-5.9],[102.2,-4],[100.6,-1.3],[98.7,1.7],[96.4,3.8]],
    java: [[105.2,-6.8],[108.3,-6.3],[110.4,-6.9],[112.6,-6.9],[114.5,-7.8],[114.4,-8.6],[110.9,-8.2],[108,-7.8],[106.4,-7.4]],
    borneo: [[109,1.4],[109.6,2],[111.4,2.4],[113,3.2],[114.3,4.6],[116,6],[117.7,6.4],[119.2,5.1],[118.1,4.3],[117.6,3],[118.1,1],[117.5,-0.8],[116.6,-2.2],[116.2,-3.9],[114.5,-3.9],[113,-3.1],[111.5,-3.4],[110.2,-2.9],[110,-1.5],[109,0]],
    newGuinea: [[131,-1.3],[133,-0.7],[135,-3.3],[137.5,-1.6],[141,-2.6],[145,-4.3],[146,-5.8],[147.6,-6.1],[147.8,-8],[150.2,-10.6],[147.4,-10.2],[146,-8.2],[144,-7.7],[143.3,-9],[141,-9.1],[139,-8.1],[138,-6.5],[137.6,-5.1],[135,-4.4],[133,-4],[132,-2.9]],
    luzon: [[120,18.5],[122.2,18.5],[122,16.6],[121.6,14.3],[124,13],[123.9,12.3],[120.6,14.4],[120,16.2]],
    mindanao: [[122,7],[122.8,8],[125.3,9.7],[126.6,7.3],[125.4,5.7],[124,6.5]],
    taiwan: [[120.1,23],[121,25.2],[121.9,24.6],[120.8,22]],
    madagascar: [[49.3,-12],[50.4,-15.5],[49.4,-18],[48,-22.5],[47.1,-25],[45.2,-25.5],[43.7,-23.5],[43.3,-21.5],[44.4,-19.5],[44,-17.3],[46.5,-15.7],[48,-13.6]],
    cuba: [[-85,21.9],[-82.6,23.1],[-80,23.2],[-77,21.6],[-74.2,20.2],[-77.6,19.9],[-78.7,21.6],[-81.5,22.1],[-84,21.6]],
    hispaniola: [[-74.4,18.4],[-72.6,19.9],[-69.9,19.7],[-68.4,18.6],[-71,18.2],[-73,18]],
  };
  const SEAS = {
    blackSea: [[27.8,42],[28.5,43.8],[29.7,45.3],[30.7,46.5],[33,46],[33.5,44.5],[35.5,45.1],[36.6,45.3],[37.5,44.7],[39,44.2],[41.6,41.6],[40,41],[36.5,41.3],[35,42],[33.5,42],[31.2,41.1],[29,41.2],[28,41.6]],
    caspian: [[46.7,44.5],[49.2,46.5],[51.5,47],[53,46.2],[51.3,45.3],[52.8,42],[53.9,40.5],[54.5,37.3],[53.9,36.9],[51,36.7],[49,37.6],[48.9,38.4],[49.4,40.2],[47.6,42.6],[47.3,43.4]],
  };

  // Smooth closed outline (Catmull-Rom spline -> cubic Béziers) for a soft, hand-drawn look.
  function smoothPath(coords) {
    const p = coords.map(([lon, lat]) => project(lon, lat));
    const n = p.length;
    const f = (v) => v.toFixed(1);
    let d = `M${f(p[0].x)} ${f(p[0].y)}`;
    for (let i = 0; i < n; i++) {
      const p0 = p[(i - 1 + n) % n], p1 = p[i], p2 = p[(i + 1) % n], p3 = p[(i + 2) % n];
      const c1x = p1.x + (p2.x - p0.x) / 6, c1y = p1.y + (p2.y - p0.y) / 6;
      const c2x = p2.x - (p3.x - p1.x) / 6, c2y = p2.y - (p3.y - p1.y) / 6;
      d += ` C${f(c1x)} ${f(c1y)} ${f(c2x)} ${f(c2y)} ${f(p2.x)} ${f(p2.y)}`;
    }
    return d + "Z";
  }

  // Country borders (Natural Earth, via world-atlas), drawn as soft dashed lines and
  // clipped to our simplified coastlines. Loaded after the map, so it never slows it down.
  const BORDERS_URL = "https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-110m.json";
  const TOPOJSON_URL = "https://cdn.jsdelivr.net/npm/topojson-client@3.1.0/dist/topojson-client.min.js";
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src; s.onload = resolve; s.onerror = reject;
      document.head.appendChild(s);
    });
  }
  async function drawBorders(svg) {
    const layer = svg.querySelector("[data-borders]");
    if (!layer || !global.fetch) return;
    try {
      if (!global.topojson) await loadScript(TOPOJSON_URL);
      const world = await (await fetch(BORDERS_URL)).json();
      const mesh = global.topojson.mesh(world, world.objects.countries, (a, b) => a !== b);
      const f = (v) => v.toFixed(1);
      const d = mesh.coordinates.map((line) => line.map(([lon, lat], i) => {
        const p = project(lon, lat);
        return (i ? "L" : "M") + f(p.x) + " " + f(p.y);
      }).join("")).join(" ");
      layer.setAttribute("d", d);
    } catch (e) { /* no borders: the map still works */ }
  }

  function draw(svg) {
    const land = Object.values(LAND).map(smoothPath).join(" ");
    const seas = Object.values(SEAS).map(smoothPath).join(" ");
    svg.querySelector("[data-land-shadow]").setAttribute("d", land);
    svg.querySelectorAll("[data-shallows]").forEach((el) => el.setAttribute("d", land));
    svg.querySelectorAll("[data-land-clip]").forEach((el) => el.setAttribute("d", land));
    drawBorders(svg);
    svg.querySelector("[data-land]").setAttribute("d", land);
    svg.querySelector("[data-seas]").setAttribute("d", seas);
  }

  /*
   * The characters' places. `pin` is the real spot (lon, lat); `badge` is where the
   * character stands on the map (x, y in the 1000 x 440 map), so close places don't overlap.
   * Sadie travels: she is in London on even days and New York on odd days.
   */
  const places = [
    { id: "tess", name: "Tess", char: "tess", place: "Kingston", country: "Jamaica", tz: "America/Jamaica", pin: [-76.79, 17.99], badge: [258, 262], game: "Tess's Tide Pools", href: "games/tide-pools/index.html",
      status: ["Tess is visiting the turtle nesting beaches in Jamaica.", "Tess is swimming over the coral reefs near Montego Bay.", "Tess is listening to reggae music in Kingston.", "Tess is counting the baby turtles on the beach. She never forgets a number!"] },
    { id: "henry", name: "Henry", char: "henry", place: "The Cove", home: true, game: "Henry's Sandcastle Rescue", href: "games/sandcastle-rescue/index.html",
      status: ["Henry is building a brand-new sandcastle.", "Henry is trying on a shiny new shell.", "Henry is watching the waves. He hopes they stay small today!"] },
    { id: "sadie", name: "Captain Sadie", char: "sadie", game: "Sadie's Big City Race", href: "games/city-race/index.html", travels: true,
      stops: {
        london: { place: "London", country: "UK", tz: "Europe/London", pin: [-0.1, 51.5], badge: [584, 44],
          status: ["Sadie has landed in London. She's having tea and biscuits!", "Sadie is flying over Tower Bridge.", "Sadie is riding a red double-decker bus."] },
        nyc: { place: "New York", country: "USA", tz: "America/New_York", pin: [-74, 40.7], badge: [250, 78],
          status: ["Sadie has landed in New York. She's eating a bagel in Central Park!", "Sadie is flying past the Statue of Liberty.", "Sadie is taking a yellow taxi to Times Square."] },
      } },
    { id: "otto", name: "Inspector Otto", char: "otto", place: "Halifax", country: "Nova Scotia, Canada", tz: "America/Halifax", pin: [-63.5752, 44.6488], badge: [372, 98], game: "The Lighthouse Mystery", href: "games/lighthouse-mystery/index.html",
      status: ["Otto is at the lighthouse in Peggy's Cove, Nova Scotia, searching for clues.", "Otto found a strange footprint near the lighthouse. Who left it?", "Otto is interviewing the lighthouse keeper over a cup of hot chocolate."] },
    { id: "samantha", name: "Samantha", char: "samantha", place: "Seoul", country: "South Korea", tz: "Asia/Seoul", pin: [127, 37.5], badge: [884, 86], game: "Cove Sound Stage", href: "games/sound-stage/index.html",
      status: ["Samantha is rehearsing for her big concert in Seoul.", "Samantha is learning a new dance in Seoul.", "Samantha is writing a new song about the sea."] },
    { id: "stella", name: "Stella", char: "stella", place: "New York", country: "USA", tz: "America/New_York", pin: [-74, 40.7], badge: [176, 100], game: "Stella's Deli Dash", href: "games/deli-dash/index.html",
      status: ["Stella is serving bagels at the deli. Her next audition is on Friday!", "Stella is singing show tunes while she makes sandwiches.", "Stella is learning her lines for a Broadway musical between customers.", "Stella just served her hundredth pickle of the day."] },
    { id: "cuthbert", name: "Cuthbert", char: "cuthbert", place: "Valletta", country: "Malta", tz: "Europe/Malta", pin: [14.51, 35.9], badge: [596, 150], game: "Cuthbert's Colour Change", href: "games/colour-change/index.html",
      status: ["Cuthbert is hiding next to a colourful luzzu boat. Can you see him?", "Cuthbert is turning gold to match the stone walls of Valletta.", "Cuthbert is practising a new disguise in the Grand Harbour.", "Cuthbert changed colour six times before breakfast!"] },
    { id: "finn", name: "Finn", char: "finn", place: "Singapore", country: "", tz: "Asia/Singapore", pin: [103.8, 1.35], badge: [812, 226], game: "Finn's Splash Dash", href: "games/splash-dash/index.html",
      status: ["Finn is training for Splash Dash in Marina Bay.", "Finn is practising his jumps near the Singapore Flyer.", "Finn is exploring the giant trees at Gardens by the Bay."] },
  ];

  const COVE = { pin: [-38, 18], badges: { henry: [430, 290] } };

  global.CoveWorld = { W, H, project, draw, places, COVE };
})(typeof window !== "undefined" ? window : globalThis);
