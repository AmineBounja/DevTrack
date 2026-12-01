package com.devtrack.bootstrap;

import com.devtrack.entity.Comment;
import com.devtrack.entity.Project;
import com.devtrack.entity.Role;
import com.devtrack.entity.Task;
import com.devtrack.entity.TaskPriority;
import com.devtrack.entity.TaskStatus;
import com.devtrack.entity.User;
import com.devtrack.repository.CommentRepository;
import com.devtrack.repository.ProjectRepository;
import com.devtrack.repository.TaskRepository;
import com.devtrack.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Component
@Order(1)
@ConditionalOnProperty(prefix = "app.demo-data", name = "enabled", havingValue = "true")
public class DemoDataSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DemoDataSeeder.class);

    private final UserRepository userRepository;
    private final ProjectRepository projectRepository;
    private final TaskRepository taskRepository;
    private final CommentRepository commentRepository;
    private final PasswordEncoder passwordEncoder;

    public DemoDataSeeder(UserRepository userRepository, ProjectRepository projectRepository,
                          TaskRepository taskRepository, CommentRepository commentRepository,
                          PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.projectRepository = projectRepository;
        this.taskRepository = taskRepository;
        this.commentRepository = commentRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        User manager = ensureUser("manager@devtrack.local", "Manager@12345",
                "Marc", "Manager", Role.PROJECT_MANAGER);
        User lina = ensureUser("lina@devtrack.local", "Lina@12345", "Lina", "Dev", Role.DEVELOPER);
        User sam = ensureUser("sam@devtrack.local", "Sam@12345", "Sam", "Dev", Role.DEVELOPER);
        User nora = ensureUser("nora@devtrack.local", "Nora@12345", "Nora", "Dev", Role.DEVELOPER);

        if (projectRepository.count() > 0) {
            log.info("Des projets existent deja : donnees de demonstration non dupliquees.");
            return;
        }

        LocalDate today = LocalDate.now();

        Project portal = new Project("Refonte du portail client",
                "Moderniser le portail client : nouvelles maquettes, paiement en ligne et suivi des commandes.",
                today.minusDays(30), today.plusDays(30), manager);
        portal.addMember(manager);
        portal.addMember(lina);
        portal.addMember(sam);
        portal.addMember(nora);

        Project mobile = new Project("Application mobile interne",
                "Application mobile de pointage et de validation des conges pour les equipes terrain.",
                today.minusDays(20), today.plusDays(15), manager);
        mobile.addMember(manager);
        mobile.addMember(lina);
        mobile.addMember(sam);

        Project migration = new Project("Migration base de donnees",
                "Migration du serveur PostgreSQL vers une version supportee et mise en place des sauvegardes.",
                today.minusDays(45), today.minusDays(2), manager);
        migration.addMember(manager);
        migration.addMember(sam);
        migration.addMember(nora);

        projectRepository.saveAll(List.of(portal, mobile, migration));

        List<Task> tasks = new ArrayList<>();
        tasks.add(task(portal, "Maquettes du nouveau portail", "Produire les ecrans desktop et mobile.",
                TaskPriority.HIGH, TaskStatus.TODO, today.plusDays(5), lina));
        tasks.add(task(portal, "Integration du paiement en ligne", "Brancher le prestataire de paiement et gerer les erreurs.",
                TaskPriority.CRITICAL, TaskStatus.IN_PROGRESS, today.plusDays(2), sam));
        tasks.add(task(portal, "Revue accessibilite", "Verifier les contrastes et la navigation au clavier.",
                TaskPriority.MEDIUM, TaskStatus.IN_REVIEW, today.plusDays(7), nora));
        tasks.add(task(portal, "Correction du formulaire de contact", "Corriger la validation cote client.",
                TaskPriority.LOW, TaskStatus.DONE, today.minusDays(5), lina));
        tasks.add(task(portal, "Tests de non-regression", "Couvrir les parcours de commande.",
                TaskPriority.MEDIUM, TaskStatus.DONE, today.minusDays(2), sam));

        tasks.add(task(mobile, "Ecran de pointage", "Creer l'ecran de pointage quotidien.",
                TaskPriority.MEDIUM, TaskStatus.TODO, today.plusDays(10), lina));
        tasks.add(task(mobile, "API de validation des conges", "Exposer les endpoints de validation.",
                TaskPriority.HIGH, TaskStatus.IN_PROGRESS, today.plusDays(3), sam));
        tasks.add(task(mobile, "Notifications push", "Notifier les managers des demandes en attente.",
                TaskPriority.LOW, TaskStatus.IN_REVIEW, today.plusDays(6), lina));
        tasks.add(task(mobile, "Authentification biométrique", "Ajouter la connexion par empreinte.",
                TaskPriority.HIGH, TaskStatus.DONE, today.minusDays(1), sam));
        tasks.add(task(mobile, "Documentation utilisateur", "Rediger le guide de prise en main.",
                TaskPriority.CRITICAL, TaskStatus.TODO, today.plusDays(1), lina));

        tasks.add(task(migration, "Sauvegarde complete", "Realiser et verifier la restauration d'une sauvegarde.",
                TaskPriority.CRITICAL, TaskStatus.IN_PROGRESS, today.minusDays(3), sam));
        tasks.add(task(migration, "Migration des donnees", "Migrer les donnees de production vers la nouvelle instance.",
                TaskPriority.HIGH, TaskStatus.TODO, today.minusDays(1), nora));
        tasks.add(task(migration, "Mise a jour de la documentation", "Documenter la nouvelle procedure de restauration.",
                TaskPriority.MEDIUM, TaskStatus.DONE, today.minusDays(8), sam));

        taskRepository.saveAll(tasks);

        List<Comment> comments = new ArrayList<>();
        comments.add(new Comment("Les maquettes sont disponibles dans le dossier partage, merci de les relire.",
                manager, tasks.get(0)));
        comments.add(new Comment("Je commence par les ecrans mobiles des demain.", lina, tasks.get(0)));
        comments.add(new Comment("Le prestataire de paiement a valide nos cles de test.", sam, tasks.get(1)));
        comments.add(new Comment("Attention aux cas de refus de paiement, il faut un message clair.", manager, tasks.get(1)));
        comments.add(new Comment("La sauvegarde de nuit a ete restauree avec succes sur l'environnement de test.",
                sam, tasks.get(10)));
        commentRepository.saveAll(comments);

        log.info("Donnees de demonstration creees : 3 projets, {} taches, {} commentaires.",
                tasks.size(), comments.size());
    }

    private Task task(Project project, String title, String description, TaskPriority priority,
                      TaskStatus status, LocalDate dueDate, User assignee) {
        Task task = new Task(title, description, priority, dueDate, project);
        task.setStatus(status);
        task.setAssignee(assignee);
        return task;
    }

    private User ensureUser(String email, String password, String firstName, String lastName, Role role) {
        return userRepository.findByEmailIgnoreCase(email)
                .orElseGet(() -> userRepository.save(new User(firstName, lastName, email,
                        passwordEncoder.encode(password), role)));
    }
}
