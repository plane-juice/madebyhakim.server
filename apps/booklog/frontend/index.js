const ServerAdress = "/Library";

let isserver = null;
let libname = null;
let TOKEN_MAX_AGE;
let borrowVideoData={}

const ImagesList = [];
async function borrowBook(bookID, password = "") {
  await sleep((1000 / borrowVideoData.fps) * Math.floor(borrowVideoData.ImagesPerVideo / 2));
  const data= await imagesToWebM(ImagesList,borrowVideoData.maxPictureSize,borrowVideoData.fps,borrowVideoData.width*borrowVideoData.height)
  console.log(data)
  return await Borrow(data.images,data.video, bookID, password);
}

async function runCamera() {
    try{
  await initCamera();
  setInterval(async () => {
    ImagesList.push(captureFrame());

    ImagesList.splice(0, ImagesList.length - borrowVideoData.ImagesPerVideo);

    showImage(
      ImagesList[ImagesList.length - 1],
      document.getElementById("imageDiv")
    );
  }, 1000 / borrowVideoData.fps);
    }
    catch(e){
        console.log(e);
        const img=await imageToImageData('images/NoCamera.png');
        for(let i=0;i< borrowVideoData.ImagesPerVideo;i++){
            ImagesList.push(img)
        }
        showImage(
      img,
      document.getElementById("imageDiv")
    );
        
    }
}



Start1();
