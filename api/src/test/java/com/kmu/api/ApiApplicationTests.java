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
    @Autowired jakarta.persistence.EntityManager db;

    @BeforeEach
    void setup(@Autowired WebApplicationContext context) {
        mvc = MockMvcBuilders.webAppContextSetup(context).build();
    }

    private String addPlace(String name, int x, int z) throws Exception {
        String body = "{\"name\":\"" + name + "\",\"category\":\"food\",\"x\":" + x + ",\"z\":" + z + "}";
        var res = mvc.perform(post("/api/places").contentType("application/json").content(body)).andReturn().getResponse();
        return mapper.readTree(res.getContentAsByteArray()).get("id").asString();
    }

    private String addMission(String name, String action, int x, int z) throws Exception {
        String body = "{\"name\":\"" + name + "\",\"title\":\"" + name + " 미션\",\"x\":" + x + ",\"z\":" + z + ",\"action\":\"" + action + "\"}";
        var res = mvc.perform(post("/api/missions").contentType("application/json").content(body)).andReturn().getResponse();
        return mapper.readTree(res.getContentAsByteArray()).get("id").asString();
    }

    @Test
    void adminToken() {
        new com.kmu.api.global.config.AdminToken("").check(null);
        var guard = new com.kmu.api.global.config.AdminToken("secret");
        guard.check("secret");
        assertThrows(org.springframework.web.server.ResponseStatusException.class, () -> guard.check("nope"));
        assertThrows(org.springframework.web.server.ResponseStatusException.class, () -> guard.check(null));
    }

    @Test
    void profilesArePrivate() throws Exception {
        var me = mvc.perform(get("/api/profile")).andReturn().getResponse().getCookie("campus_visitor");
        assertNotNull(me);
        assertTrue(me.isHttpOnly());
        String profile = """
            {"name":" 캠퍼스 ","role":"freshman","character":"cat"}
            """;
        mvc.perform(put("/api/profile").cookie(me).contentType("application/json").content(profile))
                .andExpect(status().isOk()).andExpect(jsonPath("$.name").value("캠퍼스"));
        mvc.perform(get("/api/profile").cookie(me)).andExpect(jsonPath("$.character").value("cat"));
        mvc.perform(get("/api/profile")).andExpect(content().string(""));
        mvc.perform(put("/api/profile").cookie(me).contentType("application/json")
                .content(profile.replace("freshman","admin"))).andExpect(status().isBadRequest());
    }

    private org.springframework.test.web.servlet.request.MockMultipartHttpServletRequestBuilder report() {
        var request = multipart("/api/place-reports");
        request.param("name","학교 앞").param("category","photo").param("x","115").param("z","35");
        return request;
    }

    @Test
    @org.springframework.transaction.annotation.Transactional
    void moderatedReport() throws Exception {
        var out = new java.io.ByteArrayOutputStream();
        javax.imageio.ImageIO.write(new java.awt.image.BufferedImage(2,2,1), "png", out);
        byte[] png = out.toByteArray();
        var result = mvc.perform(report().file("photo",png).param("placeId","gate"))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.status").value("PENDING"))
                .andReturn().getResponse();
        long id = mapper.readTree(result.getContentAsByteArray()).get("reportId").asLong();
        String path = "/api/places/" + id + "/photo";
        mvc.perform(get("/api/places")).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(get(path)).andExpect(status().isNotFound());
        db.createQuery("update PlaceReport set approved=true where id=:id").setParameter("id",id).executeUpdate();
        db.clear();
        mvc.perform(get("/api/places")).andExpect(jsonPath("$[0].imageUrl").value(path));
        mvc.perform(get(path)).andExpect(content().bytes(png));
    }

    @Test
    void inputAndRoutes() throws Exception {
        mvc.perform(report()).andExpect(status().isCreated());
        mvc.perform(report().file("photo",new byte[]{1})).andExpect(status().isUnsupportedMediaType());
        mvc.perform(report().param("placeId","unknown")).andExpect(status().isBadRequest());
        mvc.perform(report().param("memo","a".repeat(201))).andExpect(status().isBadRequest());
        mvc.perform(get("/api/posts")).andExpect(status().isNotFound());
        mvc.perform(get("/api/posts/1/comments")).andExpect(status().isNotFound());
        mvc.perform(options("/api/profile").header("Origin","http://localhost:5173")
                .header("Access-Control-Request-Method","PUT"))
                .andExpect(header().string("Access-Control-Allow-Credentials","true"));
        mvc.perform(options("/api/profile").header("Origin","https://example.org")
                .header("Access-Control-Request-Method","PUT")).andExpect(status().isForbidden());
    }
    @Test
    @org.springframework.transaction.annotation.Transactional
    void placeDetailAndFavorites() throws Exception {
        String path = "/api/places/" + addPlace("꿀사발", 45, 262);
        var me = mvc.perform(get(path)).andExpect(jsonPath("$.liked").value(false))
                .andReturn().getResponse().getCookie("campus_visitor");
        for (boolean liked : new boolean[]{true,true,false}) {
            mvc.perform(put(path+"/favorite").cookie(me).contentType("application/json")
                    .content("{\"liked\":"+liked+"}")).andExpect(jsonPath("$.liked").value(liked));
            mvc.perform(get(path).cookie(me)).andExpect(jsonPath("$.liked").value(liked));
            mvc.perform(get(path)).andExpect(jsonPath("$.liked").value(false));
        }
        mvc.perform(get("/api/places/missing")).andExpect(status().isNotFound());
    }

    @Test
    @org.springframework.transaction.annotation.Transactional
    void placePosts() throws Exception {
        String base = "/api/places/" + addPlace("플레이스엔", 115, 35);
        var cookie = mvc.perform(get(base)).andReturn().getResponse().getCookie("campus_visitor");
        String body = """
            {"text":"잔디가 좋아요","tag":"친구랑","x":115,"z":35}
            """;
        mvc.perform(post(base+"/posts").cookie(cookie).contentType("application/json").content(body.replace("115","0")))
                .andExpect(status().isConflict());
        mvc.perform(post(base+"/posts").cookie(cookie).contentType("application/json").content(body))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.author").value("나"));
        mvc.perform(get(base)).andExpect(jsonPath("$.posts[0].text").value("[친구랑] 잔디가 좋아요"))
                .andExpect(jsonPath("$.posts[0].author").value("익명"));
    }

    @Test
    void dailyMissions() throws Exception {
        String base = "/api/missions";
        String gate = addMission("정문","PHOTO",95,214), bugak = addMission("북악관","GREET",74,-33);
        var me = mvc.perform(get(base).param("x","74").param("z","-33"))
                .andExpect(jsonPath("$.recommendedId").value(bugak))
                .andExpect(jsonPath("$.items.length()").value(2))
                .andReturn().getResponse().getCookie("campus_visitor");
        mvc.perform(get(base).param("x","0")).andExpect(status().isBadRequest());
        String complete = base + "/" + gate + "/complete";
        String photo = "{\"x\":113,\"z\":214,\"action\":\"PHOTO\"}";
        mvc.perform(put(complete).contentType("application/json").content(photo)).andExpect(status().isUnauthorized());
        mvc.perform(put(complete).cookie(me).contentType("application/json").content("{\"x\":114,\"z\":214}"))
                .andExpect(jsonPath("$.code").value("OUT_OF_RANGE"));
        mvc.perform(put(complete).cookie(me).contentType("application/json").content(photo.replace("PHOTO","GREET")))
                .andExpect(jsonPath("$.code").value("INVALID_ACTION"));
        for (int i=0;i<2;i++)
            mvc.perform(put(complete).cookie(me).contentType("application/json").content(photo))
                    .andExpect(jsonPath("$.newlyCompleted").value(i==0));
        mvc.perform(get(base).cookie(me).param("filter","done")).andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.doneCount").value(1)).andExpect(jsonPath("$.totalCount").value(2));
        mvc.perform(get(base).cookie(me).param("filter","todo").param("x","95").param("z","214"))
                .andExpect(jsonPath("$.recommendedId").value(bugak)).andExpect(jsonPath("$.items.length()").value(1));
        mvc.perform(get(base)).andExpect(jsonPath("$.doneCount").value(0));
    }

    @Test
    @org.springframework.transaction.annotation.Transactional
    void addMission() throws Exception {
        String body = "{\"name\":\"본부관\",\"title\":\"본부관 앞 인사\",\"x\":115,\"z\":35,\"action\":\"GREET\"}";
        var res = mvc.perform(post("/api/missions").contentType("application/json").content(body))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.emoji").value("📍")).andReturn().getResponse();
        String id = mapper.readTree(res.getContentAsByteArray()).get("id").asString();
        mvc.perform(post("/api/missions").contentType("application/json").content(body.replace("115","null")))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/missions").param("x","115").param("z","35"))
                .andExpect(jsonPath("$.items[?(@.id=='" + id + "')].nearby").value(true));
    }

    @Test
    @org.springframework.transaction.annotation.Transactional
    void pins() throws Exception {
        var me = mvc.perform(get("/api/profile")).andReturn().getResponse().getCookie("campus_visitor");
        String body = "{\"text\":\"여기 벤치 좋아요\",\"tag\":\"혼밥\",\"x\":10,\"z\":-20}";
        mvc.perform(post("/api/pins").contentType("application/json").content(body)).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/pins").cookie(me).contentType("application/json").content(body))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.author").value("나"));
        mvc.perform(get("/api/pins")).andExpect(jsonPath("$[0].text").value("[혼밥] 여기 벤치 좋아요"))
                .andExpect(jsonPath("$[0].author").value("익명"));
        String pin = mapper.readTree(mvc.perform(get("/api/pins")).andReturn().getResponse().getContentAsByteArray()).get(0).get("id").asString();
        mvc.perform(patch("/api/pins/" + pin).contentType("application/json").content("{\"text\":\"바뀜\"}"))
                .andExpect(jsonPath("$.text").value("바뀜"));
        mvc.perform(patch("/api/pins/" + pin).contentType("application/json").content("{\"category\":\"cat\"}"))
                .andExpect(jsonPath("$.category").value("cat")).andExpect(jsonPath("$.text").value("바뀜"));
        mvc.perform(post("/api/pins").cookie(me).contentType("application/json").content(body.replace("}", ",\"category\":\"dog\"}")))
                .andExpect(status().isBadRequest());
        mvc.perform(delete("/api/pins/" + pin)).andExpect(status().isNoContent());
        mvc.perform(get("/api/pins")).andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    @org.springframework.transaction.annotation.Transactional
    void adminPlace() throws Exception {
        var me = mvc.perform(get("/api/profile")).andReturn().getResponse().getCookie("campus_visitor");
        String place = "{\"name\":\"뒷산 벤치\",\"category\":\"cat\",\"x\":-50,\"z\":-120}";
        var res = mvc.perform(post("/api/places").contentType("application/json").content(place))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.category").value("cat")).andReturn().getResponse();
        String id = mapper.readTree(res.getContentAsByteArray()).get("id").asString();
        mvc.perform(post("/api/places").contentType("application/json").content(place.replace("\"cat\"","\"dog\"")))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/api/places/" + id + "/posts").cookie(me).contentType("application/json")
                .content("{\"text\":\"고양이 자주 와요\",\"x\":-50,\"z\":-120}")).andExpect(status().isCreated());
    }

    @Test
    @org.springframework.transaction.annotation.Transactional
    void adminEditAndDelete() throws Exception {
        String id = addPlace("벤치", 10, 10), base = "/api/places/" + id;
        var me = mvc.perform(get("/api/profile")).andReturn().getResponse().getCookie("campus_visitor");
        mvc.perform(patch(base).contentType("application/json").content("{\"category\":\"cat\"}"))
                .andExpect(jsonPath("$.category").value("cat")).andExpect(jsonPath("$.name").value("벤치"));
        var out = new java.io.ByteArrayOutputStream();
        javax.imageio.ImageIO.write(new java.awt.image.BufferedImage(2,2,1), "png", out);
        mvc.perform(multipart(base + "/photo").file("photo", out.toByteArray()))
                .andExpect(jsonPath("$.imageUrl").value("/api/places/" + id.substring(7) + "/photo"));
        var res = mvc.perform(post(base + "/posts").cookie(me).contentType("application/json")
                .content("{\"text\":\"hi\",\"x\":10,\"z\":10}")).andReturn().getResponse();
        String tip = mapper.readTree(res.getContentAsByteArray()).get("id").asString();
        mvc.perform(patch(base + "/posts/" + tip).contentType("application/json").content("{\"text\":\"bye\"}"))
                .andExpect(jsonPath("$.text").value("bye"));
        mvc.perform(delete(base + "/posts/" + tip)).andExpect(status().isNoContent());
        mvc.perform(get(base)).andExpect(jsonPath("$.posts.length()").value(0));
        mvc.perform(delete(base)).andExpect(status().isNoContent());
        mvc.perform(get(base)).andExpect(status().isNotFound());

        String m = addMission("정문","GREET",95,214);
        mvc.perform(put("/api/missions/" + m).contentType("application/json")
                .content("{\"name\":\"정문\",\"title\":\"바뀐 제목\",\"x\":95,\"z\":214,\"action\":\"PHOTO\"}"))
                .andExpect(jsonPath("$.title").value("바뀐 제목")).andExpect(jsonPath("$.action").value("PHOTO"));
        mvc.perform(multipart("/api/missions/" + m + "/photo").file("photo", out.toByteArray()))
                .andExpect(jsonPath("$.imageUrl").value("/api/missions/" + m + "/photo"));
        mvc.perform(get("/api/missions/" + m + "/photo")).andExpect(content().bytes(out.toByteArray()));
        mvc.perform(delete("/api/missions/" + m)).andExpect(status().isNoContent());
        mvc.perform(delete("/api/missions/" + m)).andExpect(status().isNotFound());
    }
}
