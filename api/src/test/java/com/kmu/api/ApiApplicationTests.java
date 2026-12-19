package com.kmu.api;

import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import tools.jackson.databind.ObjectMapper;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
class ApiApplicationTests {
    @Autowired ObjectMapper mapper;
    MockMvc mvc;
    static final String POSTS = "/api/posts";
    @BeforeEach
    void setup(@Autowired WebApplicationContext context) {
        mvc = MockMvcBuilders.webAppContextSetup(context).build();
    }

    private org.springframework.test.web.servlet.request.MockMultipartHttpServletRequestBuilder form() {
        var form = multipart(POSTS);
        form.param("buildingId","way/172246888").param("title","질문").param("content","체육관");
        return form;
    }

    @Test
    void boardLifecycle() throws Exception {
        var response = mvc.perform(form()).andExpect(status().isCreated())
                .andExpect(jsonPath("$.isMine").value(true)).andExpect(jsonPath("$.owner").doesNotExist())
                .andReturn().getResponse();
        Cookie owner = response.getCookie("campus_visitor");
        assertNotNull(owner);
        assertTrue(owner.isHttpOnly());
        long id = mapper.readTree(response.getContentAsByteArray()).get("postId").asLong();
        String path = POSTS + "/" + id;
        mvc.perform(delete(path)).andExpect(status().isUnauthorized());
        var other = mvc.perform(form()).andExpect(status().isCreated()).andReturn().getResponse();
        var stranger = other.getCookie("campus_visitor");
        long otherId = mapper.readTree(other.getContentAsByteArray()).get("postId").asLong();
        mvc.perform(delete(path).cookie(stranger)).andExpect(status().isForbidden());
        mvc.perform(multipart(org.springframework.http.HttpMethod.PATCH,path).cookie(owner).param("title","edited"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.title").value("edited"))
                .andExpect(jsonPath("$.content").value("체육관"));
        mvc.perform(get(POSTS).param("buildingId","way/172246888").param("size","1"))
                .andExpect(jsonPath("$.hasNext").value(true)).andExpect(jsonPath("$.items[0].postId").value(otherId));
        mvc.perform(get(POSTS).param("buildingId","way/172246889")).andExpect(jsonPath("$.items").isEmpty());
        for (int i = 0; i < 2; i++)
            mvc.perform(put(path + "/like").cookie(owner)).andExpect(status().isOk())
                    .andExpect(jsonPath("$.likeCount").value(1)).andExpect(jsonPath("$.isLiked").value(true));
        mvc.perform(get(path)).andExpect(jsonPath("$.isLiked").value(false));
        mvc.perform(delete(path + "/like").cookie(owner)).andExpect(jsonPath("$.likeCount").value(0));
        var comment = mvc.perform(post(path + "/comments").cookie(owner).contentType("application/json")
                .content("{\"content\":\"hello\"}")).andExpect(status().isCreated()).andReturn().getResponse();
        String url = path + "/comments/" + mapper.readTree(comment.getContentAsByteArray()).get("id").asLong();
        mvc.perform(get(path + "/comments")).andExpect(jsonPath("$[0].content").value("hello"));
        mvc.perform(delete(url).cookie(stranger)).andExpect(status().isForbidden());
        mvc.perform(delete(url).cookie(owner)).andExpect(status().isNoContent());
        mvc.perform(post(POSTS + "/me/bulk-delete").cookie(owner).contentType("application/json")
                .content("{\"postIds\":["+id+","+otherId+"]}")).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("NOT_POST_OWNER"));
        mvc.perform(get(POSTS + "/me").cookie(owner)).andExpect(jsonPath("$.totalCount").value(1))
                .andExpect(jsonPath("$.items[0].buildingName").value("체육관"));
        mvc.perform(post(POSTS + "/me/bulk-delete").cookie(owner).contentType("application/json")
                .content("{\"postIds\":["+id+"]}")).andExpect(jsonPath("$.deletedCount").value(1));
        mvc.perform(get(path)).andExpect(status().isNotFound());
        mvc.perform(delete(POSTS + "/me").cookie(stranger)).andExpect(jsonPath("$.deletedCount").value(1));
    }

    @Test
    void imageLifecycle() throws Exception {
        var out = new java.io.ByteArrayOutputStream();
        javax.imageio.ImageIO.write(new java.awt.image.BufferedImage(2,2,1), "png", out);
        byte[] png = out.toByteArray();
        mvc.perform(form().file("images",new byte[]{1})).andExpect(status().isUnsupportedMediaType());
        mvc.perform(form().file("images",png).file("images",png).file("images",png).file("images",png))
                .andExpect(jsonPath("$.code").value("IMAGE_COUNT_EXCEEDED"));
        var response = mvc.perform(form().file("images",png)).andExpect(status().isCreated()).andReturn().getResponse();
        var owner = response.getCookie("campus_visitor");
        var data = mapper.readTree(response.getContentAsByteArray());
        String path = POSTS + "/" + data.get("postId").asLong();
        var image = data.get("images").get(0);
        String url = image.get("url").asString();
        mvc.perform(get(url)).andExpect(content().bytes(png));
        mvc.perform(multipart(org.springframework.http.HttpMethod.PATCH,path).cookie(owner)
                .param("removeImageIds",image.get("imageId").asString())).andExpect(jsonPath("$.images").isEmpty());
        mvc.perform(get(url)).andExpect(status().isNotFound());
        mvc.perform(delete(path + "/delete").cookie(owner)).andExpect(status().isNoContent());
    }

    @Test
    void validationAndCors() throws Exception {
        mvc.perform(get(POSTS).param("buildingId","unknown")).andExpect(status().isNotFound());
        mvc.perform(multipart(POSTS)).andExpect(status().isBadRequest());
        mvc.perform(options(POSTS).header("Origin","http://localhost:5173")
                .header("Access-Control-Request-Method","POST"))
                .andExpect(header().string("Access-Control-Allow-Credentials","true"));
        mvc.perform(options(POSTS).header("Origin","https://example.org")
                .header("Access-Control-Request-Method","POST")).andExpect(status().isForbidden());
    }

    @Test
    void dailyMissions() throws Exception {
        String base = "/api/missions";
        var me = mvc.perform(get(base).param("x","74").param("z","-33"))
                .andExpect(jsonPath("$.recommendedId").value("m2"))
                .andExpect(jsonPath("$.items.length()").value(5))
                .andReturn().getResponse().getCookie("campus_visitor");
        mvc.perform(get(base).param("x","0")).andExpect(status().isBadRequest());
        String start = base + "/m1/start", complete = base + "/m1/complete";
        String photo = "{\"x\":110,\"z\":214,\"action\":\"PHOTO\"}";
        mvc.perform(put(start).contentType("application/json").content(photo)).andExpect(status().isUnauthorized());
        mvc.perform(put(start).cookie(me).contentType("application/json").content("{\"x\":111,\"z\":214}"))
                .andExpect(jsonPath("$.code").value("OUT_OF_RANGE"));
        mvc.perform(put(complete).cookie(me).contentType("application/json").content(photo))
                .andExpect(jsonPath("$.code").value("MISSION_NOT_STARTED"));
        for (int i=0;i<2;i++)
            mvc.perform(put(start).cookie(me).contentType("application/json").content(photo))
                    .andExpect(jsonPath("$.started").value(true));
        mvc.perform(put(complete).cookie(me).contentType("application/json").content(photo.replace("PHOTO","GREET")))
                .andExpect(jsonPath("$.code").value("INVALID_ACTION"));
        for (int i=0;i<2;i++)
            mvc.perform(put(complete).cookie(me).contentType("application/json").content(photo))
                    .andExpect(jsonPath("$.newlyCompleted").value(i==0));
        mvc.perform(get(base).cookie(me).param("filter","done")).andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.doneCount").value(1)).andExpect(jsonPath("$.totalCount").value(5));
        mvc.perform(get(base).cookie(me).param("filter","todo").param("x","95").param("z","214"))
                .andExpect(jsonPath("$.recommendedId").value("m4")).andExpect(jsonPath("$.items.length()").value(4));
        mvc.perform(get(base)).andExpect(jsonPath("$.doneCount").value(0));
    }
}
