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
    static final String INPUT = """
            {"buildingId":"way/172246888","title":"질문","content":"체육관"}
            """;

    @BeforeEach
    void setup(@Autowired WebApplicationContext context) {
        mvc = MockMvcBuilders.webAppContextSetup(context).build();
    }

    @Test
    void boardLifecycle() throws Exception {
        var response = mvc.perform(post(POSTS).contentType("application/json").content(INPUT))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.mine").value(true))
                .andExpect(jsonPath("$.owner").doesNotExist()).andReturn().getResponse();
        Cookie owner = response.getCookie("campus_visitor");
        assertNotNull(owner);
        assertTrue(owner.isHttpOnly());
        String path = POSTS + "/" + mapper.readTree(response.getContentAsByteArray()).get("id").asLong();
        mvc.perform(delete(path)).andExpect(status().isForbidden());
        mvc.perform(put(path).contentType("application/json").content(INPUT))
                .andExpect(status().isForbidden());
        mvc.perform(put(path).cookie(owner).contentType("application/json")
                .content("{\"title\":\"edited\",\"content\":\"ok\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.title").value("edited"));
        mvc.perform(post(POSTS).contentType("application/json").content(INPUT))
                .andExpect(status().isCreated());
        mvc.perform(get(POSTS).param("buildingId","way/172246888").param("size","1"))
                .andExpect(jsonPath("$.length()").value(1)).andExpect(jsonPath("$[0].title").value("질문"));
        mvc.perform(get(POSTS).param("buildingId","way/172246889")).andExpect(jsonPath("$").isEmpty());
        for (int i = 0; i < 2; i++)
            mvc.perform(put(path + "/like").cookie(owner)).andExpect(status().isNoContent());
        mvc.perform(get(path)).andExpect(jsonPath("$.likeCount").value(1))
                .andExpect(jsonPath("$.liked").value(false));
        mvc.perform(delete(path + "/like").cookie(owner)).andExpect(status().isNoContent());
        var comment = mvc.perform(post(path + "/comments").cookie(owner).contentType("application/json")
                .content("{\"content\":\"hello\"}")).andExpect(status().isCreated()).andReturn().getResponse();
        String url = path + "/comments/" + mapper.readTree(comment.getContentAsByteArray()).get("id").asLong();
        mvc.perform(get(path + "/comments")).andExpect(jsonPath("$[0].content").value("hello"));
        mvc.perform(delete(url)).andExpect(status().isForbidden());
        mvc.perform(delete(url).cookie(owner)).andExpect(status().isNoContent());
        mvc.perform(get(path)).andExpect(jsonPath("$.commentCount").value(0))
                .andExpect(jsonPath("$.likeCount").value(0));
        mvc.perform(delete(path).cookie(owner)).andExpect(status().isNoContent());
        mvc.perform(get(path)).andExpect(status().isNotFound());
    }

    @Test
    void validationAndCors() throws Exception {
        mvc.perform(get(POSTS).param("buildingId","unknown")).andExpect(status().isBadRequest());
        mvc.perform(post(POSTS).contentType("application/json").content("{}")).andExpect(status().isBadRequest());
        mvc.perform(options(POSTS).header("Origin","http://localhost:5173")
                .header("Access-Control-Request-Method","POST"))
                .andExpect(header().string("Access-Control-Allow-Credentials","true"));
        mvc.perform(options(POSTS).header("Origin","https://example.org")
                .header("Access-Control-Request-Method","POST")).andExpect(status().isForbidden());
    }
}
