import { Component, OnInit, ChangeDetectorRef, ElementRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { UserService } from '../../core/services/user.service';
import { RolEntity, User } from '../../core/models/user.model';
import { UniqueUserValidator } from '../../core/validators/unique-user.validator';
import { RoleLabelPipe } from '../../shared/pipes/role-label.pipe';

@Component({
  selector: 'app-user-management',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RoleLabelPipe],
  templateUrl: './user-management.html',
  styleUrls: ['./user-management.css']
})
export class UserManagement implements OnInit {
  @ViewChild('formCard') formCard?: ElementRef<HTMLElement>;

  userForm!: FormGroup;
  users: User[] = [];
  roles: RolEntity[] = [];
  editingUserId: number | null = null;
  formStatusMessage: string = 'Completar Datos';
  feedbackMessage: string = '';
  errorMessage: string = '';

  constructor(
    private fb: FormBuilder,
    private userService: UserService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.initForm();
    this.loadRoles();
    this.loadUsers();
    this.subscribeToStatusChanges();
  }

  private initForm(): void {
    this.userForm = this.fb.group({
      nombre: ['', [Validators.required, Validators.pattern('^[a-zA-ZáéíóúÁÉÍÓÚñÑ ]+$')]],
      apellido: ['', [Validators.required, Validators.pattern('^[a-zA-ZáéíóúÁÉÍÓÚñÑ ]+$')]],
      dni: [
        '',
        [Validators.required, Validators.pattern('^[0-9]{8}$')],
        [UniqueUserValidator.dniExists(this.userService, () => this.getCurrentDni())]
      ],
      email: [
        '',
        [Validators.required, Validators.email],
        [UniqueUserValidator.correoExists(this.userService, () => this.getCurrentCorreo())]
      ],
      idRol: [null, [Validators.required]],
      estado: [true],
      password: ['', [Validators.required, Validators.minLength(6)]]
    });
  }

  private getCurrentDni(): string | null {
    if (!this.editingUserId) return null;
    const u = this.users.find(x => x.idUsuario === this.editingUserId);
    return u ? u.dni : null;
  }

  private getCurrentCorreo(): string | null {
    if (!this.editingUserId) return null;
    const u = this.users.find(x => x.idUsuario === this.editingUserId);
    return u ? u.email : null;
  }

  private subscribeToStatusChanges(): void {
    this.userForm.statusChanges.subscribe((status: string) => {
      this.formStatusMessage = `Estado del Formulario: ${status}`;
    });
  }

  loadRoles(): void {
    this.userService.getRoles().subscribe({
      next: (data: RolEntity[]) => {
        this.roles = data;
        if (data.length > 0 && !this.userForm.get('idRol')?.value) {
          this.userForm.patchValue({ idRol: data[0].idRol });
        }
        this.cdr.detectChanges();
      }
    });
  }

  loadUsers(): void {
    this.userService.getAll().subscribe({
      next: (data: User[]) => {
        this.users = data;
        this.cdr.detectChanges();
      },
      error: (err: Error) => {
        this.errorMessage = err.message;
        this.cdr.detectChanges();
      }
    });
  }

  onSubmit(): void {
    if (this.userForm.invalid) {
      this.userForm.markAllAsTouched();
      return;
    }

    const payload = this.userForm.value;
    this.feedbackMessage = '';
    this.errorMessage = '';

    if (this.editingUserId) {
      this.userService.update(this.editingUserId, payload).subscribe({
        next: () => {
          this.feedbackMessage = 'Usuario actualizado correctamente.';
          this.resetForm();
          this.loadUsers();
        },
        error: (err: Error) => {
        this.errorMessage = err.message;
        this.cdr.detectChanges();
      }
      });
    } else {
      this.userService.create(payload).subscribe({
        next: () => {
          this.feedbackMessage = 'Usuario registrado correctamente.';
          this.resetForm();
          this.loadUsers();
        },
        error: (err: Error) => {
        this.errorMessage = err.message;
        this.cdr.detectChanges();
      }
      });
    }
  }

  onEdit(user: User): void {
    this.editingUserId = user.idUsuario!;
    this.userForm.patchValue({
      nombre: user.nombre,
      apellido: user.apellido,
      dni: user.dni,
      email: user.email,
      idRol: user.rol?.idRol ?? null,
      estado: user.estado ?? true,
      password: 'DEFAULT_PASSWORD'
    });
    this.focusForm();
  }

  private focusForm(): void {
    setTimeout(() => {
      const element = this.formCard?.nativeElement;
      if (!element) return;
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
      element.classList.remove('editing-highlight');
      void element.offsetWidth;
      element.classList.add('editing-highlight');
      setTimeout(() => element.classList.remove('editing-highlight'), 1800);
    });
  }

  onDelete(id: number): void {
    if (confirm('¿Está seguro de eliminar este usuario?')) {
      this.userService.delete(id).subscribe({
        next: () => {
          this.feedbackMessage = 'Usuario eliminado.';
          this.loadUsers();
        },
        error: (err: Error) => {
        this.errorMessage = err.message;
        this.cdr.detectChanges();
      }
      });
    }
  }

  resetForm(): void {
    this.editingUserId = null;
    this.userForm.reset({
      idRol: this.roles[0]?.idRol ?? null,
      estado: true
    });
  }
}
