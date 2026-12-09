let post_container = document.querySelector(".posts-container");

  async function GetPost() {
     let loading = document.createElement('p');
      loading.textContent = "Loading...."
      post_container.append(loading)
   try {
    
     let Posts =   await fetch("https://jsonplaceholder.typicode.com/posts")
        if(!Posts.ok){
           throw new Error("Failed to fetch comments");
        }

         let data = await Posts.json()
           loading.textContent = ""
             

            data.forEach((e) => {
        
    let card = document.createElement("div");

    let title = document.createElement("h2");
    title.textContent = e.title;

    let description = document.createElement("p");
    description.textContent = e.body.slice(0, 150) + "....";

    let button = document.createElement("button");
    button.textContent = "Read More";

    let commentsContainer = document.createElement("div");
    let loadings = document.createElement("p")
    loadings.textContent = "Loading..."
      loadings.textContent = "";

    card.append(title)
    card.append(description)
     card.append(button)
     card.append(loadings);
     card.append(commentsContainer);

  post_container.appendChild(card);
       
  let isOpen = false;
  button.addEventListener('click', async function(){
      
     try {
          if(isOpen){
         commentsContainer.innerHTML = "";
         isOpen = false;
         button.innerText = "Read More";
         return;
     }
             loadings.textContent = "Loading";
          let ComentApi =  await fetch(`https://jsonplaceholder.typicode.com/posts/${e.id}/comments`)

          if(!ComentApi.ok){
            throw new Error("Failed to fetch comments");
        }
 
   
          let data_comments = await ComentApi.json()
                loadings.textContent = "";
             
   
     data_comments.forEach((comment)=>{
             

    let commentDiv = document.createElement("div");

    let name = document.createElement("h3");
    name.textContent = comment.name;


    let body = document.createElement("p");
    body.textContent = comment.body;


    commentDiv.append(name);
    commentDiv.append(body);


    commentsContainer.appendChild(commentDiv);
          


     })


     



       

        

        isOpen = true;
    button.textContent = "Hide Comments";
     }
  
     catch (error){
             loadings.textContent = "Something went wrong!";
            
             console.log(error);
     }
  
  
    })
  
   });

   } catch (error) {
        loading.textContent = "Something is Wrong"
        console.log(error);
        
   }
 }

  GetPost()

 





   


     

     