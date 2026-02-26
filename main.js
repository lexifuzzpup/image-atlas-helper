const startButton = document.querySelector("#start");

startButton.addEventListener("click", () => {
    promptFiles(true, ".png").then(files => {
        loadImages(files);
    })
})


function promptFiles(multiple, accept) {
    return new Promise((res, rej) => {
        console.log("Asking for files");

        const filePicker = document.createElement("input");
        filePicker.type = "file";
        filePicker.multiple = multiple;
        filePicker.accept = accept;

        filePicker.onchange = () => {
            console.log("Files changed");
            if(filePicker.files.length == 0) return;

            res(filePicker.files);
        }

        filePicker.click();

    })
}

async function loadImages(files) {
    console.log("Loading " + files.length + " file(s)");
    const imagePromises = new Array;
    for(const file of files) {
        imagePromises.push(loadImage(file).then(image => ({ image, file })));
    }

    const loaded = await Promise.all(imagePromises);
    console.log("Loaded files, creating atlas");

    const atlas = createAtlas(loaded);
    const container = document.createElement("div");
    const buttons = document.createElement("div");

    const replaceButton = document.createElement("button");
    replaceButton.textContent = "Replace";
    replaceButton.addEventListener("click", () => {
        promptFiles(false, ".png")
        .then(files => loadImage(files[0]))
        .then(image => {
            atlas.width = image.width;
            atlas.height = image.height;
            atlas.getContext("2d").drawImage(image, 0, 0);
        })
    })
    
    const downloadButton = document.createElement("button");
    downloadButton.textContent = "Download";
    downloadButton.addEventListener("click", () => {
        atlas.toBlob(blob => {
            downloadBlob(blob, crypto.randomUUID() + ".png");
        })
    })
    
    const exportButton = document.createElement("button");
    exportButton.textContent = "Export";
    exportButton.addEventListener("click", () => {
        sliceAtlas(atlas, loaded)
        .then(zipExport => zipExport.generateAsync({ type: "blob" }))
        .then(blob => {
            downloadBlob(blob, crypto.randomUUID() + ".zip");
        })
    })

    buttons.append(replaceButton, downloadButton, exportButton);
    container.append(atlas, buttons);
    document.body.appendChild(container);
}
function downloadBlob(blob, name) {
    const link = document.createElement("a");
    link.download = name;
    link.href = URL.createObjectURL(blob);
    link.click();
}

function loadImage(file) {
    return new Promise((res, rej) => {
        const image = new Image();
        
        image.onload = () => {
            res(image);
        }
        image.src = URL.createObjectURL(file);
    })
}

function getLoadedDimensions(loaded) {
    const columns = Math.ceil(Math.sqrt(loaded.length));
    const rows = Math.ceil(loaded.length / columns);

    const imageWidth = loaded[0].image.width;
    const imageHeight = loaded[0].image.height;

    return {
        columns, rows,
        imageWidth, imageHeight,
        canvasWidth: columns * imageWidth,
        canvasHeight: rows * imageHeight
    }
}

function createAtlas(loaded) {
    const {
        columns, rows,
        imageWidth, imageHeight,
        canvasWidth, canvasHeight
    } = getLoadedDimensions(loaded);

    console.log(columns + " columns, " + rows + " rows");
    console.log(imageWidth + "x" + imageHeight + " images");

    const canvas = document.createElement("canvas");    
    canvas.width = canvasWidth;
    canvas.height = canvasHeight;

    const ctx = canvas.getContext("2d");

    for(let i = 0; i < loaded.length; i++) {
        const x = (i % columns) * imageWidth;
        const y = Math.floor(i / columns) * imageHeight;

        ctx.drawImage(loaded[i].image, x, y);
    }

    return canvas;
}

/** @param {HTMLCanvasElement} canvas */
async function sliceAtlas(canvas, loaded) {
    const {
        columns, rows,
        imageWidth, imageHeight,
        canvasWidth, canvasHeight
    } = getLoadedDimensions(loaded);

    const scaleX = canvas.width / canvasWidth;
    const scaleY = canvas.height / canvasHeight;


    const ctx = canvas.getContext("2d");
    const zipExport = new JSZip();

    for(let i = 0; i < loaded.length; i++) {
        const x = (i % columns) * imageWidth;
        const y = Math.floor(i / columns) * imageHeight;

        const tile = ctx.getImageData(
            Math.round(x * scaleX),
            Math.round(y * scaleY),
            Math.round(imageWidth * scaleX),
            Math.round(imageHeight * scaleY)
        );

        const fileName = loaded[i].file.name;
        zipExport.file(fileName, await imageDataToBlob(tile));
    }

    return zipExport;
}

function imageDataToBlob(imageData) {
    const canvas = document.createElement("canvas");
    canvas.width = imageData.width;
    canvas.height = imageData.height;
    
    const ctx = canvas.getContext("2d");
    ctx.putImageData(imageData, 0, 0);
    
    return new Promise((res, rej) => {
        canvas.toBlob(blob => res(blob));
    });
}