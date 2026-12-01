package com.devtrack;

import com.devtrack.entity.Role;
import com.devtrack.entity.User;
import com.devtrack.repository.CommentRepository;
import com.devtrack.repository.ProjectRepository;
import com.devtrack.repository.TaskRepository;
import com.devtrack.repository.UserRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class DevTrackApiIntegrationTest {

    private static final String AUTHORIZATION = "Authorization";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ProjectRepository projectRepository;

    @Autowired
    private TaskRepository taskRepository;

    @Autowired
    private CommentRepository commentRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private User admin;
    private User manager;
    private User developer;
    private User outsider;
    private String adminToken;
    private String managerToken;
    private String developerToken;
    private String outsiderToken;

    @BeforeEach
    void setUp() throws Exception {
        commentRepository.deleteAll();
        taskRepository.deleteAll();
        projectRepository.deleteAll();
        userRepository.deleteAll();

        admin = saveUser("Amina", "Admin", "admin@test.local", "Admin@12345", Role.ADMIN);
        manager = saveUser("Marc", "Manager", "manager@test.local", "Manager@12345", Role.PROJECT_MANAGER);
        developer = saveUser("Lina", "Dev", "lina@test.local", "Lina@12345", Role.DEVELOPER);
        outsider = saveUser("Olga", "Other", "olga@test.local", "Olga@12345", Role.DEVELOPER);

        adminToken = login("admin@test.local", "Admin@12345");
        managerToken = login("manager@test.local", "Manager@12345");
        developerToken = login("lina@test.local", "Lina@12345");
        outsiderToken = login("olga@test.local", "Olga@12345");
    }

    @Test
    void authenticationAndUserAccessAreSecured() throws Exception {
        mockMvc.perform(get("/api/dashboard"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"firstName":"Nina","lastName":"Nouvelle",
                                 "email":"nina@test.local","password":"Passw0rd1"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.user.role").value("DEVELOPER"))
                .andExpect(jsonPath("$.user.passwordHash").doesNotExist());

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"firstName":"Nina","lastName":"Nouvelle",
                                 "email":"nina@test.local","password":"Passw0rd1"}
                                """))
                .andExpect(status().isConflict());

        mockMvc.perform(get("/api/users").header(AUTHORIZATION, bearer(developerToken)))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/users").header(AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(5))
                .andExpect(jsonPath("$.content[0].passwordHash").doesNotExist());

        mockMvc.perform(get("/api/users")
                        .header(AUTHORIZATION, bearer(adminToken))
                        .param("search", "lina")
                        .param("role", "DEVELOPER"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].email").value("lina@test.local"));

        mockMvc.perform(get("/api/auth/me").header(AUTHORIZATION, bearer(developerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("lina@test.local"))
                .andExpect(jsonPath("$.passwordHash").doesNotExist());
    }

    @Test
    void projectAndTaskLifecycleRespectsPermissions() throws Exception {
        String today = LocalDate.now().toString();
        String dueDate = LocalDate.now().plusDays(10).toString();

        MvcResult projectResult = mockMvc.perform(post("/api/projects")
                        .header(AUTHORIZATION, bearer(managerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Portail client","description":"Refonte du portail",
                                 "startDate":"%s","dueDate":"%s"}
                                """.formatted(today, dueDate)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.manager.email").value("manager@test.local"))
                .andExpect(jsonPath("$.status").value("ACTIVE"))
                .andReturn();
        int projectId = readLong(projectResult, "$.id").intValue();

        mockMvc.perform(get("/api/projects/{id}", projectId)
                        .header(AUTHORIZATION, bearer(outsiderToken)))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/projects").header(AUTHORIZATION, bearer(outsiderToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(0));

        mockMvc.perform(post("/api/projects/{id}/members", projectId)
                        .header(AUTHORIZATION, bearer(managerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"userId\":" + developer.getId() + "}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.email").value("lina@test.local"));

        mockMvc.perform(get("/api/projects/{id}", projectId)
                        .header(AUTHORIZATION, bearer(developerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Portail client"));

        String taskDueDate = LocalDate.now().plusDays(5).toString();
        MvcResult taskResult = mockMvc.perform(post("/api/tasks")
                        .header(AUTHORIZATION, bearer(managerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"Maquettes","description":"Produire les maquettes",
                                 "priority":"HIGH","dueDate":"%s","assigneeId":%d,"projectId":%d}
                                """.formatted(taskDueDate, developer.getId(), projectId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.assignee.email").value("lina@test.local"))
                .andReturn();
        int taskId = readLong(taskResult, "$.id").intValue();

        mockMvc.perform(patch("/api/tasks/{id}/status", taskId)
                        .header(AUTHORIZATION, bearer(developerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"IN_PROGRESS\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"));

        mockMvc.perform(patch("/api/tasks/{id}/priority", taskId)
                        .header(AUTHORIZATION, bearer(developerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"priority\":\"CRITICAL\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.priority").value("CRITICAL"));

        mockMvc.perform(patch("/api/tasks/{id}/status", taskId)
                        .header(AUTHORIZATION, bearer(outsiderToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"DONE\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/projects")
                        .header(AUTHORIZATION, bearer(developerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Interdit","description":"Tentative",
                                 "startDate":"%s","dueDate":"%s"}
                                """.formatted(today, dueDate)))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/tasks")
                        .header(AUTHORIZATION, bearer(developerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"Interdit","description":"Tentative","priority":"LOW","projectId":%d}
                                """.formatted(projectId)))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/tasks/{id}/comments", taskId)
                        .header(AUTHORIZATION, bearer(developerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Premier retour sur les maquettes\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.author.email").value("lina@test.local"));

        mockMvc.perform(get("/api/tasks/{id}/comments", taskId)
                        .header(AUTHORIZATION, bearer(managerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));

        mockMvc.perform(get("/api/tasks")
                        .header(AUTHORIZATION, bearer(developerToken))
                        .param("projectId", String.valueOf(projectId))
                        .param("status", "IN_PROGRESS")
                        .param("search", "maqu"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1));

        mockMvc.perform(get("/api/dashboard").header(AUTHORIZATION, bearer(developerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalProjects").value(1))
                .andExpect(jsonPath("$.totalTasks").value(1))
                .andExpect(jsonPath("$.inProgressTasks").value(1))
                .andExpect(jsonPath("$.tasksByStatus.IN_PROGRESS").value(1))
                .andExpect(jsonPath("$.tasksByPriority.CRITICAL").value(1));

        mockMvc.perform(get("/api/dashboard").header(AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalProjects").value(1))
                .andExpect(jsonPath("$.recentActivities.length()").value(2));

        mockMvc.perform(delete("/api/projects/{id}", projectId)
                        .header(AUTHORIZATION, bearer(managerToken)))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/projects/{id}", projectId)
                        .header(AUTHORIZATION, bearer(managerToken)))
                .andExpect(status().isNotFound());
    }

    @Test
    void adminManagesUsersAndBusinessRulesAreValidated() throws Exception {
        mockMvc.perform(patch("/api/users/{id}", developer.getId())
                        .header(AUTHORIZATION, bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"firstName":"Lina","lastName":"Dev","role":"PROJECT_MANAGER","enabled":true}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("PROJECT_MANAGER"));

        mockMvc.perform(patch("/api/users/{id}", admin.getId())
                        .header(AUTHORIZATION, bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"firstName":"Amina","lastName":"Admin","role":"DEVELOPER","enabled":true}
                                """))
                .andExpect(status().isUnprocessableEntity());

        mockMvc.perform(patch("/api/users/{id}", admin.getId())
                        .header(AUTHORIZATION, bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"firstName":"Amina","lastName":"Admin","role":"ADMIN","enabled":false}
                                """))
                .andExpect(status().isUnprocessableEntity());

        mockMvc.perform(post("/api/projects")
                        .header(AUTHORIZATION, bearer(managerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Dates invalides","description":"Test",
                                 "startDate":"2026-05-10","dueDate":"2026-05-01"}
                                """))
                .andExpect(status().isUnprocessableEntity());

        mockMvc.perform(post("/api/users")
                        .header(AUTHORIZATION, bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"firstName":"Nouveau","lastName":"Membre","email":"nouveau@test.local",
                                 "password":"Passw0rd1","role":"DEVELOPER"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.role").value("DEVELOPER"))
                .andExpect(jsonPath("$.passwordHash").doesNotExist());

        mockMvc.perform(get("/api/users")
                        .header(AUTHORIZATION, bearer(managerToken)))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/users")
                        .header(AUTHORIZATION, bearer(adminToken))
                        .param("search", "nouveau"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].email").value("nouveau@test.local"));
    }

    private User saveUser(String firstName, String lastName, String email, String password, Role role) {
        return userRepository.save(new User(firstName, lastName, email,
                passwordEncoder.encode(password), role));
    }

    private String login(String email, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginPayload(email, password))))
                .andExpect(status().isOk())
                .andReturn();
        String token = JsonPath.read(result.getResponse().getContentAsString(), "$.token");
        assertThat(token).isNotBlank();
        return token;
    }

    private String bearer(String token) {
        return "Bearer " + token;
    }

    private Long readLong(MvcResult result, String path) throws Exception {
        Object value = JsonPath.read(result.getResponse().getContentAsString(), path);
        return ((Number) value).longValue();
    }

    private record LoginPayload(String email, String password) {
    }
}
