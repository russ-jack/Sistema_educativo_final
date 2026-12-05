import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

function passwordsMatch(control: AbstractControl): ValidationErrors | null {
  const contrasena = control.get('contrasena')?.value;
  const confirmar = control.get('confirmarContrasena')?.value;
  return contrasena && confirmar && contrasena !== confirmar ? { passwordsMismatch: true } : null;
}

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './register.html',
  styleUrls: ['../login/login.css', './register.css']
})
export class Register implements OnInit {
  registroForm!: FormGroup;
  errorMessage = '';
  loading = false;

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.registroForm = this.fb.group({
      dni: ['', [Validators.required, Validators.pattern('^[0-9]{8}$')]],
      nombre: ['', [Validators.required, Validators.maxLength(100)]],
      apellido: ['', [Validators.required, Validators.maxLength(100)]],
      email: ['', [Validators.required, Validators.email, Validators.maxLength(150)]],
      contrasena: ['', [Validators.required, Validators.minLength(6), Validators.maxLength(72)]],
      confirmarContrasena: ['', [Validators.required]]
    }, { validators: passwordsMatch });
  }

  hasError(field: string, error: string): boolean {
    const control = this.registroForm.get(field);
    return !!control && control.touched && control.hasError(error);
  }

  get passwordsMismatch(): boolean {
    return this.registroForm.hasError('passwordsMismatch')
      && !!this.registroForm.get('confirmarContrasena')?.touched;
  }

  onSubmit(): void {
    if (this.registroForm.invalid) {
      this.registroForm.markAllAsTouched();
      return;
    }

    const value = this.registroForm.value;
    this.loading = true;
    this.errorMessage = '';
    this.authService.register({
      dni: String(value.dni ?? '').trim(),
      nombre: String(value.nombre ?? '').trim(),
      apellido: String(value.apellido ?? '').trim(),
      email: String(value.email ?? '').trim(),
      contrasena: String(value.contrasena ?? '')
    }).subscribe({
      next: () => {
        this.loading = false;
        this.cdr.detectChanges();
        this.router.navigate(['/dashboard/oferta']);
      },
      error: (err: Error) => {
        this.loading = false;
        this.errorMessage = err?.message || 'No se pudo completar el registro. Inténtalo nuevamente.';
        this.cdr.detectChanges();
      }
    });
  }
}
