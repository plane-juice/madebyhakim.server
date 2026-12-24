function Start2(isServer, error) {
  main.innerHTML = "";
  main.style.pointerEvents = "";
  const center = document.createElement("div");

  Object.assign(center.style, {
    width: "30rem",
    aspectRatio: "16 / 9",
    boxShadow: "0 1rem 2.5rem rgba(0, 0, 0, 0.25)", // deeper + softer
    borderRadius: "1rem",
    background: "white", // helps contrast
    padding: "2rem",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
  });

  center.innerHTML = `
  <img src="images/back.png" style="width: 2rem;position:relative;right:14rem;top:0.2rem" onclick=Start1()>
<img src="images/logo.png" style="max-width:50%">
<h2>connecting as a: ${isServer ? "library" : "client"}</h2>
${error ? "<p style=color:red>" + error + "</p>" : ``}
<div style="width:80%">
<h3 style="font-size:0.8rem;margin-bottom:0.3rem">Library name</h3>
<input style="width:calc(100% - 0.5rem);padding:0.5rem;border-radius:0.5rem;font-size:0.8rem;border-width: thin;" id="libName" placeholder="Name">
</div>
${
  isServer
    ? `
<div style="width:80%">
<h3 style="font-size:0.8rem;margin-bottom:0.3rem">Library Password</h3>
<input style="width:calc(100% - 0.5rem);padding:0.5rem;border-radius:0.5rem;font-size:0.8rem;border-width: thin;" id="libPassword" placeholder="Name">
</div>
`
    : ""
}
<button style="width:40%;padding:0.5rem;margin:1rem;border-radius:0.5rem;font-size:0.8rem;border-width: thin;" onclick="Start3(${isServer})">confirm</button>
${
  isServer
    ? `
    <button style="width:40%;padding:0.5rem;border-radius:0.5rem;font-size:0.8rem;border-width: thin;" onclick="newLibraryPage()">New library</button>
    `:``
}
<p style="font-size:0.8rem">Need help? Visit our <a href="/faq" >frequently asked questions</a> center for more info!</p>
`;

  main.appendChild(center);
}
function newLibraryPage(error){
  main.innerHTML = "";
  main.style.pointerEvents = "";
  const center = document.createElement("div");

  Object.assign(center.style, {
    width: "30rem",
    aspectRatio: "16 / 9",
    boxShadow: "0 1rem 2.5rem rgba(0, 0, 0, 0.25)", // deeper + softer
    borderRadius: "1rem",
    background: "white", // helps contrast
    padding: "2rem",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
  });
  center.innerHTML = `
  <img src="images/back.png" style="width: 2rem;position:relative;right:14rem;top:0.2rem" onclick=Start2(true)>
<img src="images/logo.png" style="max-width:50%">
<h2>Create new Library</h2>
${error ? "<p style=color:red>" + error + "</p>" : ``}
<div style="width:80%">
<h3 style="font-size:0.8rem;margin-bottom:0.3rem">Library name</h3>
<input style="width:calc(100% - 0.5rem);padding:0.5rem;border-radius:0.5rem;font-size:0.8rem;border-width: thin;" id="libName" placeholder="Name">
</div>

<div style="width:80%">
<h3 style="font-size:0.8rem;margin-bottom:0.3rem">Library Password</h3>
<input style="width:calc(100% - 0.5rem);padding:0.5rem;border-radius:0.5rem;font-size:0.8rem;border-width: thin;" id="libPassword" placeholder="Name">
</div>

<button style="width:40%;padding:0.5rem;border-radius:0.5rem;margin:1rem;font-size:0.8rem;border-width: thin;" onclick="createNewLibrary()">confirm</button>
<p style="font-size:0.8rem">Need help? Visit our <a href="/faq" >frequently asked questions</a> center for more info!</p>
`;

  main.appendChild(center);
}
async function createNewLibrary (){
    main.style.pointerEvents = "none";
  const libName = document.getElementById("libName").value;
  const libPassword =  document.getElementById("libPassword").value
    const {error} = await(await newLibrary(libName,libPassword)).json()
    if(error){
    newLibraryPage(error);
    return(error)
    }
    else
    Start3(true)
    
    return data
}
