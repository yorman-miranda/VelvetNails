import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { Cita, CitaService } from '../../../service/cita/cita.service';
import { ListaCitas } from './lista-citas';

describe('ListaCitas', () => {
  let component: ListaCitas;
  let fixture: ComponentFixture<ListaCitas>;
  const citaPendiente: Cita = {
    idCita: 1,
    dia: 10,
    mes: 5,
    anio: 2027,
    horaCita: 10,
    tiempoCita: 2,
    estadoCita: 'PENDIENTE_PAGO',
    cliente: {
      idCliente: 12,
      nombre: 'Ana',
      apellido: 'Lopez',
      documento: '123',
      telefono: '555123',
    },
  };
  const citaService = {
    obtenerTodos: vi.fn().mockReturnValue(of([])),
    actualizarAsistencia: vi.fn((id: number, asistio: boolean) => of({
      ...citaPendiente,
      idCita: id,
      asistio,
    })),
    actualizarEstado: vi.fn((id: number, estadoCita: Cita['estadoCita']) => of({
      ...citaPendiente,
      idCita: id,
      estadoCita,
    })),
    deleteCita: vi.fn().mockReturnValue(of(undefined)),
  };

  beforeEach(async () => {
    citaService.obtenerTodos.mockClear();
    citaService.actualizarAsistencia.mockClear();
    citaService.actualizarEstado.mockClear();
    citaService.deleteCita.mockClear();
    await TestBed.configureTestingModule({
      imports: [ListaCitas],
      providers: [{ provide: CitaService, useValue: citaService }],
    }).compileComponents();

    fixture = TestBed.createComponent(ListaCitas);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('offers slots within the selected date-specific hours', () => {
    const fecha = fechaFutura();
    component.fechaSeleccionada = fecha;
    component.horariosPorDia = { [fecha]: { horaInicio: 10, horaFin: 15 } };
    component.duracionSeleccionada = 2;

    expect(component.cuposDisponibles.map((cupo) => cupo.hora)).toEqual([10, 11, 12, 13, 14, 15]);
  });

  it('shows only tomorrow slots that still meet the 24-hour notice', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2030, 4, 19, 10, 0));
    try {
      expect(component.cuposDisponiblesPara('2030-05-19')).toEqual([]);
      expect(component.cuposDisponiblesPara('2030-05-20').map((cupo) => cupo.hora)[0]).toBe(10);
    } finally {
      vi.useRealTimers();
    }
  });

  it('calculates available hours independently for every day', () => {
    component.permiteAgendar = true;
    const lunes = '2030-05-20';
    const martes = '2030-05-21';

    expect(component.cuposDisponiblesPara(lunes)[0]).toEqual({
      fecha: lunes,
      hora: 8,
      duracion: 2,
    });
    expect(component.cuposDisponiblesPara(martes)[0]).toEqual({
      fecha: martes,
      hora: 8,
      duracion: 2,
    });
  });

  it('emits the selected day when booking a slot from the weekly grid', () => {
    const solicitarAgendar = vi.fn();
    component.solicitarAgendar.subscribe(solicitarAgendar);
    const fecha = '2030-05-21';
    const cupo = component.cuposDisponiblesPara(fecha)[0];

    component.agendarCupo(cupo);

    expect(solicitarAgendar).toHaveBeenCalledWith({
      fecha,
      hora: 8,
      duracion: 2,
    });
  });

  it('opens the booking flow from a valid tomorrow slot in availability mode', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2030, 4, 19, 10, 0));
    try {
      const solicitarAgendar = vi.fn();
      component.permiteAgendar = false;
      component.solicitarAgendar.subscribe(solicitarAgendar);
      const fecha = '2030-05-20';
      const cupo = component.cuposDisponiblesPara(fecha)[0];

      expect(cupo).toBeDefined();
      expect(component.esCupoAgendable(cupo)).toBe(true);
      component.semanaInicio.set('2030-05-19');
      fixture.detectChanges();
      const botones = fixture.nativeElement.querySelectorAll(
        'button.cupo-calendario'
      ) as NodeListOf<HTMLButtonElement>;
      const botonManana = Array.from(botones).find((boton) =>
        boton.getAttribute('aria-label')?.includes('20 de mayo de 2030') &&
        boton.getAttribute('aria-label')?.includes('10:00')
      );

      expect(botonManana).toBeDefined();
      botonManana?.click();

      expect(solicitarAgendar).toHaveBeenCalledWith({
        fecha,
        hora: 10,
        duracion: 2,
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it('hides a slot automatically once it falls below 24 hours of notice', async () => {
    fixture.destroy();
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2030, 4, 19, 9, 0));
    try {
      fixture = TestBed.createComponent(ListaCitas);
      component = fixture.componentInstance;
      await fixture.whenStable();
      component.semanaInicio.set('2030-05-19');
      fixture.detectChanges();

      const selector = 'button.cupo-calendario[aria-label*="20 de mayo de 2030"][aria-label*="9:00"]';
      expect(fixture.nativeElement.querySelector(selector)).not.toBeNull();

      await vi.advanceTimersByTimeAsync(1000);
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector(selector)).toBeNull();
    } finally {
      fixture.destroy();
      vi.useRealTimers();
    }
  });

  it('allows booking only when the slot starts at least 24 hours ahead', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2030, 4, 19, 10, 0));
    try {
      expect(component.esCupoAgendable({
        fecha: '2030-05-19',
        hora: 17,
        duracion: 2,
      })).toBe(false);
      expect(component.esCupoAgendable({
        fecha: '2030-05-20',
        hora: 9,
        duracion: 2,
      })).toBe(false);
      expect(component.esCupoAgendable({
        fecha: '2030-05-20',
        hora: 10,
        duracion: 2,
      })).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('offers three-hour slots at any available start time through 17:00', () => {
    const fecha = fechaFutura();
    component.fechaSeleccionada = fecha;
    component.duracionSeleccionada = 3;

    expect(component.cuposDisponibles.map((cupo) => cupo.hora))
      .toEqual([8, 9, 10, 11, 12, 13, 14, 15, 16, 17]);
  });

  it('offers non-overlapping three-hour slots when another long appointment is booked', () => {
    const fecha = fechaFutura();
    component.fechaSeleccionada = fecha;
    component.duracionSeleccionada = 3;
    component.citas.set([{
      ...citaPendiente,
      dia: Number(fecha.slice(8, 10)),
      mes: Number(fecha.slice(5, 7)),
      anio: Number(fecha.slice(0, 4)),
      horaCita: 8,
      tiempoCita: 3,
    }]);

    expect(component.cuposDisponibles.map((cupo) => cupo.hora))
      .toEqual([11, 12, 13, 14, 15, 16, 17]);
  });

  it('offers a 17:00 slot when the preceding two-hour appointment ends at 17:00', () => {
    const fecha = fechaFutura();
    component.fechaSeleccionada = fecha;
    component.duracionSeleccionada = 2;
    component.citas.set([{
      ...citaPendiente,
      dia: Number(fecha.slice(8, 10)),
      mes: Number(fecha.slice(5, 7)),
      anio: Number(fecha.slice(0, 4)),
      horaCita: 15,
      tiempoCita: 2,
    }]);

    expect(component.cuposDisponibles.map((cupo) => cupo.hora)).toContain(17);
  });

  it('does not show free slots on a day closed by the administrator in either client view', () => {
    const fecha = fechaFutura();
    component.diasCerrados = [fecha];

    for (const permiteAgendar of [false, true]) {
      component.permiteAgendar = permiteAgendar;
      expect(component.cuposDisponiblesPara(fecha)).toEqual([]);
    }
  });

  it('does not render free slots in the closed day column', () => {
    component.semanaSiguiente();
    component.semanaSiguiente();
    const diaCerrado = component.diasSemana[2];
    component.diasCerrados = [diaCerrado.fecha];
    fixture.detectChanges();

    const columnaCerrada = String(component.diasSemana.findIndex(
      (dia) => dia.fecha === diaCerrado.fecha
    ) + 2);
    const celdasCerradas = Array.from(
      fixture.nativeElement.querySelectorAll('.calendario-celda')
    ).filter((celda) => (celda as HTMLElement).style.gridColumn === columnaCerrada);

    expect(celdasCerradas).toHaveLength(component.horas.length);
    expect(celdasCerradas.every((celda) =>
      (celda as HTMLElement).querySelector('.cupo-calendario') === null
    )).toBe(true);
    expect(fixture.nativeElement.querySelector('.cupo-calendario')).not.toBeNull();
  });

  it('keeps closed days blank in the client and admin weekly calendars', () => {
    const [anio, mes, dia] = component.diasSemana[2].fecha.split('-').map(Number);
    const fechaCerrada = `${anio}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
    component.diasCerrados = [fechaCerrada];
    component.citas.set([{ ...citaPendiente, anio, mes, dia }]);

    for (const vista of ['cliente', 'admin'] as const) {
      component.vista = vista;
      component.modoAdmin = 'calendario';
      fixture.detectChanges();

      expect(component.citasCalendario).toEqual([]);
      expect(component.agendaMovil).toEqual([]);
      expect(fixture.nativeElement.querySelector('.cita-calendario, .evento-cita-admin')).toBeNull();
    }
  });

  it('shows pending on the occupied block for a pending appointment', () => {
    const [anio, mes, dia] = component.diasSemana[2].fecha.split('-').map(Number);
    component.citas.set([{ ...citaPendiente, anio, mes, dia }]);
    fixture.detectChanges();

    const bloque = fixture.nativeElement.querySelector('.cita-calendario') as HTMLElement;
    expect(bloque.textContent).toContain('Pendiente');
    expect(bloque.getAttribute('aria-label')).toContain('Pendiente');
    expect(bloque.classList).toContain('pendiente');
  });

  it('confirms payment by persisting the appointment status', () => {
    component.citas.set([citaPendiente]);

    component.actualizarEstadoCita(citaPendiente, 'CONFIRMADA');

    expect(citaService.actualizarEstado).toHaveBeenCalledWith(1, 'CONFIRMADA');
    expect(component.citas()[0].estadoCita).toBe('CONFIRMADA');
  });

  it('deletes rejected appointments and removes them from the calendar', () => {
    component.citas.set([citaPendiente]);
    component.modoAdmin = 'calendario';
    component.citaCalendarioSeleccionada.set(citaPendiente);

    component.actualizarEstadoCita(citaPendiente, 'RECHAZADA');

    expect(citaService.deleteCita).toHaveBeenCalledWith(1);
    expect(citaService.actualizarEstado).not.toHaveBeenCalled();
    expect(component.citas()).toEqual([]);
    expect(component.citasCalendario).toEqual([]);
    expect(component.citaCalendarioSeleccionada()).toBeNull();
  });

  it('separates pending and confirmed appointments in the admin view', () => {
    const citaConfirmada: Cita = {
      ...citaPendiente,
      idCita: 2,
      estadoCita: 'CONFIRMADA',
    };
    component.vista = 'admin';
    component.citas.set([citaPendiente, citaConfirmada]);
    fixture.detectChanges();

    expect(component.citasAdminFiltradas).toEqual([citaPendiente]);
    expect(component.cantidadCitas('PENDIENTE_PAGO')).toBe(1);
    expect(fixture.nativeElement.textContent).toContain('Confirmar pago');
    expect(fixture.nativeElement.textContent).toContain('Rechazar cita');

    component.filtroEstado.set('CONFIRMADA');
    fixture.detectChanges();

    expect(component.citasAdminFiltradas).toEqual([citaConfirmada]);
    expect(fixture.nativeElement.textContent).toContain('Volver a pendiente');
  });

  it('shows appointment details and attendance controls from the admin calendar', () => {
    const [anio, mes, dia] = component.diasSemana[2].fecha.split('-').map(Number);
    const citaSemana: Cita = { ...citaPendiente, anio, mes, dia };
    component.vista = 'admin';
    component.modoAdmin = 'calendario';
    component.citas.set([citaSemana]);
    fixture.detectChanges();

    const evento = fixture.nativeElement.querySelector('.evento-cita-admin') as HTMLButtonElement;
    expect(evento).not.toBeNull();
    expect(evento.textContent).toContain('10:00');
    expect(evento.textContent).not.toContain('Ana');
    evento.click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="dialog"]')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Información de la cita');
    expect(fixture.nativeElement.textContent).toContain('123');
    expect(fixture.nativeElement.textContent).toContain('Marcar como asistió');

    component.marcarAsistencia(citaSemana);

    expect(citaService.actualizarAsistencia).toHaveBeenCalledWith(citaSemana.idCita, true);
    expect(component.citaCalendarioSeleccionada()?.asistio).toBe(true);

    const cerrar = fixture.nativeElement.querySelector('.cerrar-detalle-cita') as HTMLButtonElement;
    cerrar.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
  });

  it('shows booked appointments in a readable mobile agenda', () => {
    const [anio, mes, dia] = component.diasSemana[2].fecha.split('-').map(Number);
    const citaSemana: Cita = { ...citaPendiente, anio, mes, dia };
    component.vista = 'admin';
    component.modoAdmin = 'calendario';
    component.citas.set([citaSemana]);
    fixture.detectChanges();

    const tarjeta = fixture.nativeElement.querySelector('.cita-agenda-movil') as HTMLButtonElement;
    expect(tarjeta).not.toBeNull();
    expect(tarjeta.textContent).toContain('10:00 a. m.');
    expect(tarjeta.textContent).toContain('12:00 p. m.');
    expect(tarjeta.textContent).toContain('Ana Lopez');
    expect(tarjeta.textContent).toContain('Pendiente de pago');
    expect(tarjeta.classList).toContain('pendiente');

    tarjeta.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).not.toBeNull();
  });

  it('renders pending appointments across their full duration', () => {
    const [anio, mes, dia] = component.diasSemana[2].fecha.split('-').map(Number);
    component.citas.set([{
      ...citaPendiente,
      dia,
      mes,
      anio,
      horaCita: 8,
      tiempoCita: 2,
    }]);
    fixture.detectChanges();

    const evento = fixture.nativeElement.querySelector('.cita-calendario.ocupada') as HTMLElement;
    expect(evento).not.toBeNull();
    expect(evento.style.gridRow).toBe('2 / span 2');
    expect(evento.textContent.trim()).toBe('Pendiente');
    expect(fixture.nativeElement.querySelectorAll('.calendario-dia-header')).toHaveLength(7);
  });

  it('keeps an appointment in its own day when advancing the week', () => {
    component.semanaSiguiente();
    const [anio, mes, dia] = component.diasSemana[0].fecha.split('-').map(Number);
    component.citas.set([{
      ...citaPendiente,
      dia,
      mes,
      anio,
      horaCita: 8,
      tiempoCita: 3,
    }]);
    fixture.detectChanges();

    const evento = fixture.nativeElement.querySelector('.cita-calendario.ocupada') as HTMLElement;
    expect(component.citasCalendario).toHaveLength(1);
    expect(evento.style.gridRow).toBe('2 / span 3');
    expect(evento.style.gridColumn).toBe('2');
  });

  it('uses compact 12-hour labels for narrow calendars', () => {
    expect(component.formatearHoraCompacta(8)).toBe('8a');
    expect(component.formatearHoraCompacta(16)).toBe('4p');
  });

  it('releases rejected appointments from public availability', () => {
    const fecha = fechaFutura();
    component.fechaSeleccionada = fecha;
    component.citas.set([{
      idCita: 1,
      dia: Number(fecha.slice(8, 10)),
      mes: Number(fecha.slice(5, 7)),
      anio: Number(fecha.slice(0, 4)),
      horaCita: 10,
      tiempoCita: 2,
      estadoCita: 'RECHAZADA',
      cliente: {
        idCliente: 12,
        nombre: 'Ana',
        apellido: 'Lopez',
        documento: '123',
        telefono: '555123',
      },
    }]);

    expect(component.citasSeleccionadas).toEqual([]);
    expect(component.cuposDisponibles.map((cupo) => cupo.hora)).toContain(10);
  });

  it('keeps pending appointments blocked from public availability', () => {
    const fecha = fechaFutura();
    component.fechaSeleccionada = fecha;
    component.citas.set([{
      ...citaPendiente,
      dia: Number(fecha.slice(8, 10)),
      mes: Number(fecha.slice(5, 7)),
      anio: Number(fecha.slice(0, 4)),
    }]);

    expect(component.cuposDisponibles.map((cupo) => cupo.hora)).not.toContain(10);
  });

  function fechaFutura(): string {
    return fechaEnDias(2);
  }

  function fechaEnDias(dias: number): string {
    const fecha = new Date();
    fecha.setDate(fecha.getDate() + dias);
    return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`;
  }
});
